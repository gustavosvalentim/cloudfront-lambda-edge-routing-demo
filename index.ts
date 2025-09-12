import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

const config = new pulumi.Config();
const stackName = pulumi.getStack();

const getResourceName = (name: string) => name + "-" + stackName;

const lambdaAssumeRole = new aws.iam.Role(
  "cloudfront-router-lambda-assume-role",
  {
    assumeRolePolicy: JSON.stringify({
      Version: "2012-10-17",
      Statement: [
        {
          Action: "sts:AssumeRole",
          Principal: {
            Service: ["lambda.amazonaws.com", "edgelambda.amazonaws.com"],
          },
          Effect: "Allow",
          Sid: "LambdaEdgeRole",
        },
      ],
    }),
    managedPolicyArns: [
      "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole",
    ],
    name: getResourceName("cloudfront-router-lambda-assume-role"),
  }
);

const lambda = new aws.lambda.Function(
  "cloudfront-router-lambda",
  {
    name: getResourceName("cloudfront-router-lambda"),
    runtime: aws.lambda.Runtime.NodeJS22dX,
    handler: "index.handler",
    code: new pulumi.asset.AssetArchive({
      ".": new pulumi.asset.FileArchive("./lambda"),
    }),
    role: lambdaAssumeRole.arn,
    memorySize: config.requireNumber("router_lambda_memory_size"),
    timeout: config.requireNumber("router_lambda_timeout"),
    publish: true, // Lambda needs to be published to be used in CloudFront
  },
  { dependsOn: [lambdaAssumeRole] }
);

const routerDistribution = new aws.cloudfront.Distribution(
  "cloudfront-router-distribution",
  {
    enabled: true,
    isIpv6Enabled: false,
    origins: [
      {
        domainName: "dummy.origin",
        originId: "dummy_origin",
        customOriginConfig: {
          originProtocolPolicy: "https-only",
          httpPort: 80,
          httpsPort: 443,
          originSslProtocols: ["TLSv1.2"],
        },
      },
    ],
    defaultCacheBehavior: {
      targetOriginId: "dummy_origin",
      viewerProtocolPolicy: "redirect-to-https",
      allowedMethods: [
        "DELETE",
        "GET",
        "HEAD",
        "OPTIONS",
        "PATCH",
        "POST",
        "PUT",
      ],
      cachedMethods: ["GET", "HEAD"],
      forwardedValues: {
        queryString: true,
        cookies: { forward: "all" },
        headers: ['*'],
      },
      lambdaFunctionAssociations: [
        {
          eventType: "origin-request",
          lambdaArn: lambda.qualifiedArn,
          includeBody: true, // This can be disabled if the Lambda@Edge function doesn't need the request body
        },
      ],
    },
    restrictions: {
      geoRestriction: {
        restrictionType: "none",
      },
    },
    viewerCertificate: {
      cloudfrontDefaultCertificate: true,
    },
    waitForDeployment: false,
  },
  {
    dependsOn: [lambda],
  }
);

export const distributionId = routerDistribution.id;
export const distributionDomainName = routerDistribution.domainName;
