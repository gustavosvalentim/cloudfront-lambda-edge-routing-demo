export const handler = async (event) => {
  const request = event.Records[0].cf.request;
  const destinationDomain = "webhook.site";

  request.origin = {
    custom: {
      domainName: destinationDomain,
      port: 443,
      protocol: "https",
      path: "/15dcf932-d002-4697-b88b-ad518057dc49",
      sslProtocols: ["TLSv1", "TLSv1.1", "TLSv1.2"],
      readTimeout: 5,
      keepaliveTimeout: 5,
      customHeaders: {},
    },
  };

  return request;
};
