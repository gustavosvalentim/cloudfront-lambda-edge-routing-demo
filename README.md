# CloudFront Lambda Edge API Router

A serverless API router built with AWS CloudFront and Lambda@Edge that dynamically routes requests to different origins based on custom logic. This project uses Pulumi for infrastructure as code to provision the necessary AWS resources.

## Architecture Overview

This project creates a CloudFront distribution with a Lambda@Edge function that intercepts incoming requests and dynamically routes them to a custom origin. The Lambda function runs at the edge locations, providing low-latency request processing and routing.

### System Architecture

```mermaid
graph TB
    Client[Client Request] --> CF[CloudFront Distribution]
    CF --> LEdge[LambdaEdge Function]
    LEdge --> Origin[Custom Origin<br/>webhook.site]

    subgraph "AWS Edge Locations"
        CF
        LEdge
    end

    subgraph "Infrastructure Components"
        IAM[IAM Role]
        Lambda[Lambda Function]
        CF --> Lambda
        Lambda --> IAM
    end

    LEdge -.->|Routes to| Origin
```

### Request Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant CF as CloudFront
    participant LE as Lambda@Edge
    participant O as Origin (webhook.site)

    C->>CF: HTTP Request
    CF->>LE: Trigger origin-request event
    LE->>LE: Process routing logic
    LE->>CF: Modified request with custom origin
    CF->>O: Forward to custom origin
    O->>CF: Response
    CF->>C: Response to client
```

## Features

- **Edge Computing**: Lambda@Edge runs at AWS edge locations for minimal latency
- **Dynamic Routing**: Custom logic to route requests to different origins
- **HTTPS Support**: Secure communication with TLS 1.2
- **Infrastructure as Code**: Pulumi for reproducible deployments
- **Cost Effective**: Pay-per-request pricing model

## Prerequisites

- **Pulumi CLI** (>= v3): [Installation Guide](https://www.pulumi.com/docs/get-started/install/)
- **Node.js** (>= 18): [Download Node.js](https://nodejs.org/)
- **pnpm**: Package manager (install with `npm install -g pnpm`)
- **AWS Credentials**: Configure via `aws configure` or environment variables
- **AWS Account**: With permissions to create CloudFront, Lambda, and IAM resources

## Project Structure

```
cloudfront-lambda-edge/
├── index.ts              # Pulumi infrastructure definition
├── lambda/
│   ├── index.mjs         # Lambda@Edge function code
│   └── package.json      # Lambda dependencies
├── package.json          # Main project dependencies
├── pnpm-lock.yaml        # Dependency lock file
├── Pulumi.yaml          # Pulumi project configuration
├── Pulumi.dev.yaml      # Pulumi stack configuration
├── tsconfig.json        # TypeScript configuration
└── README.md            # This file
```

## Getting Started

### 1. Clone and Install Dependencies

```bash
git clone <repository-url>
cd cloudfront-lambda-edge
pnpm install
```

### 2. Configure AWS Credentials

Ensure your AWS credentials are configured:

```bash
aws configure
# or set environment variables:
# export AWS_ACCESS_KEY_ID=your_access_key
# export AWS_SECRET_ACCESS_KEY=your_secret_key
# export AWS_DEFAULT_REGION=us-east-1
```

**Note**: Lambda@Edge functions must be deployed in the `us-east-1` region, even if your CloudFront distribution is in other regions.

### 3. Deploy Infrastructure

Preview the infrastructure changes:

```bash
pulumi preview
```

Deploy the infrastructure:

```bash
pulumi up
```

This will create:

- IAM role for Lambda@Edge execution
- Lambda function with the routing logic
- CloudFront distribution with Lambda@Edge association

### 4. Test the Router

After deployment, you'll get a CloudFront domain name. Test it:

```bash
curl https://your-cloudfront-domain.cloudfront.net/
```

The request will be routed to `webhook.site/15dcf932-d002-4697-b88b-ad518057dc49` as configured in the Lambda function.

## Configuration

### Lambda@Edge Function

The Lambda function (`lambda/index.mjs`) currently routes all requests to a specific webhook.site endpoint. You can modify the routing logic:

```javascript
export const handler = async (event) => {
  const request = event.Records[0].cf.request;

  // Add your custom routing logic here
  const destinationDomain = "your-api-domain.com";

  request.origin = {
    custom: {
      domainName: destinationDomain,
      port: 443,
      protocol: "https",
      path: "/your-specific-path",
      sslProtocols: ["TLSv1.2"],
      readTimeout: 5,
      keepaliveTimeout: 5,
      customHeaders: {},
    },
  };

  return request;
};
```

### CloudFront Configuration

Key CloudFront settings in `index.ts`:

- **Origin**: Currently set to `webhook.site`
- **Cache Behavior**: GET and HEAD requests are cached
- **Lambda Trigger**: `origin-request` event type
- **Security**: HTTPS redirect enabled

## Customization

### Adding Multiple Origins

To route to different origins based on request characteristics:

```javascript
export const handler = async (event) => {
  const request = event.Records[0].cf.request;
  const uri = request.uri;

  let destinationDomain;
  let path;

  if (uri.startsWith("/api/v1/")) {
    destinationDomain = "api-v1.example.com";
    path = uri.replace("/api/v1", "");
  } else if (uri.startsWith("/api/v2/")) {
    destinationDomain = "api-v2.example.com";
    path = uri.replace("/api/v2", "");
  } else {
    destinationDomain = "default.example.com";
    path = uri;
  }

  request.origin = {
    custom: {
      domainName: destinationDomain,
      port: 443,
      protocol: "https",
      path: path,
      sslProtocols: ["TLSv1.2"],
      readTimeout: 5,
      keepaliveTimeout: 5,
      customHeaders: {},
    },
  };

  return request;
};
```

### Adding Request/Response Headers

Modify headers in the Lambda function:

```javascript
// Add custom headers
request.headers["x-custom-header"] = [
  { key: "x-custom-header", value: "custom-value" },
];

// Modify existing headers
if (request.headers["user-agent"]) {
  request.headers["user-agent"][0].value = "Custom-User-Agent";
}
```

## Monitoring and Debugging

### CloudWatch Logs

Lambda@Edge logs are available in CloudWatch in the region closest to the edge location where the function executed. Check regions like:

- `us-east-1` (N. Virginia)
- `us-west-2` (Oregon)
- `eu-west-1` (Ireland)
- `ap-southeast-1` (Singapore)

### Testing Locally

You can test the Lambda function locally:

```javascript
// test-event.js
const event = {
  Records: [
    {
      cf: {
        request: {
          uri: "/test-path",
          method: "GET",
          headers: {
            "user-agent": [{ key: "user-agent", value: "test-agent" }],
          },
        },
      },
    },
  ],
};

import("./lambda/index.mjs").then((module) => {
  module.handler(event).then((result) => console.log(result));
});
```

## Cost Considerations

- **CloudFront**: Pay for data transfer and requests
- **Lambda@Edge**: Pay per request (first 1M requests free per month)
- **Data Transfer**: Charges for data transfer out of CloudFront

## Cleanup

To remove all resources:

```bash
pulumi destroy
```

To remove the Pulumi stack:

```bash
pulumi stack rm
```

## Troubleshooting

### Common Issues

1. **Lambda@Edge deployment fails**: Ensure you're deploying in `us-east-1` region
2. **CloudFront not updating**: Lambda@Edge changes can take 15-20 minutes to propagate
3. **CORS issues**: Add appropriate CORS headers in your Lambda function
4. **Timeout errors**: Increase `readTimeout` and `keepaliveTimeout` values

### Debugging Steps

1. Check CloudWatch logs in multiple regions
2. Verify Lambda function is published (versioned)
3. Test with different request patterns
4. Check CloudFront distribution status

## Security Considerations

- Lambda@Edge functions run with limited permissions
- Use HTTPS for all origins
- Validate and sanitize all inputs
- Implement proper error handling
- Consider rate limiting for production use

## Next Steps

- Add authentication/authorization logic
- Implement request/response transformation
- Add monitoring and alerting
- Set up CI/CD pipeline for deployments
- Add multiple cache behaviors for different content types

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is licensed under the MIT License.
