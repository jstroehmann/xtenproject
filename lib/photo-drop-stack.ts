import * as path from 'node:path';
import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import * as integrations from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { Runtime } from 'aws-cdk-lib/aws-lambda';

export class PhotoDropStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);
    const photos = new s3.Bucket(this, 'Photos', { blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL, encryption: s3.BucketEncryption.S3_MANAGED, enforceSSL: true, cors: [{ allowedMethods: [s3.HttpMethods.PUT], allowedOrigins: ['*'], allowedHeaders: ['content-type'] }], lifecycleRules: [{ expiration: cdk.Duration.days(365) }], removalPolicy: cdk.RemovalPolicy.RETAIN });
    const signer = new NodejsFunction(this, 'UploadUrlFunction', { entry: path.join(__dirname, '../lambda/upload-url.ts'), handler: 'handler', runtime: Runtime.NODEJS_22_X, timeout: cdk.Duration.seconds(10), memorySize: 256, environment: { PHOTO_BUCKET: photos.bucketName }, bundling: { minify: true, sourceMap: true } });
    photos.grantPut(signer);
    const api = new apigwv2.HttpApi(this, 'UploadApi', { corsPreflight: { allowHeaders: ['content-type'], allowMethods: [apigwv2.CorsHttpMethod.POST], allowOrigins: ['*'] } });
    api.addRoutes({ path: '/upload-url', methods: [apigwv2.HttpMethod.POST], integration: new integrations.HttpLambdaIntegration('SignerIntegration', signer) });
    const stage = api.defaultStage?.node.defaultChild as apigwv2.CfnStage;
    stage.defaultRouteSettings = { throttlingBurstLimit: 20, throttlingRateLimit: 10 };
    const site = new s3.Bucket(this, 'WebsiteAssets', { blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL, encryption: s3.BucketEncryption.S3_MANAGED, enforceSSL: true, removalPolicy: cdk.RemovalPolicy.DESTROY, autoDeleteObjects: true });
    const distribution = new cloudfront.Distribution(this, 'Distribution', { defaultRootObject: 'index.html', defaultBehavior: { origin: origins.S3BucketOrigin.withOriginAccessControl(site), viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS, responseHeadersPolicy: cloudfront.ResponseHeadersPolicy.SECURITY_HEADERS }, errorResponses: [{ httpStatus: 404, responseHttpStatus: 200, responsePagePath: '/index.html' }] });
    new s3deploy.BucketDeployment(this, 'DeployWebsite', { sources: [s3deploy.Source.asset(path.join(__dirname, '../frontend/dist')), s3deploy.Source.jsonData('config.json', { apiUrl: api.apiEndpoint })], destinationBucket: site, distribution, distributionPaths: ['/*'] });
    new cdk.CfnOutput(this, 'WebsiteUrl', { value: `https://${distribution.domainName}` });
    new cdk.CfnOutput(this, 'PhotoBucketName', { value: photos.bucketName });
  }
}
