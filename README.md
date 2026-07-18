# Photo Drop

A mobile-friendly, serverless photo upload page on AWS. Visitors open the site or scan its QR code, choose up to 20 photos, and upload them directly to a private S3 bucket with five-minute presigned URLs.

## Architecture

- CloudFront serves the static site from a private S3 bucket.
- API Gateway invokes a small Lambda that validates upload metadata and signs S3 `PUT` requests.
- Photos are encrypted at rest in a separate private S3 bucket and expire after 365 days.
- API throttling limits accidental or basic automated abuse.

The public site never receives AWS credentials and photo bytes do not pass through Lambda.

## Requirements

- Node.js 20 or newer
- AWS credentials for the target account
- A bootstrapped AWS CDK environment

## Develop and verify

```bash
npm install
npm test
```

`npm test` runs the upload-validation tests, builds the browser bundle, type-checks all TypeScript, and synthesizes the CloudFormation template.

## Deploy

```bash
npx cdk bootstrap
npx cdk deploy
```

Open the `WebsiteUrl` printed after deployment. Uploaded objects appear under `uploads/YYYY-MM-DD/` in the bucket named by the `PhotoBucketName` output.

To remove the website infrastructure:

```bash
npx cdk destroy
```

The website bucket is deleted with the stack. The photo bucket is deliberately retained; delete it manually only after preserving any photos you want to keep.

## Operational notes

- Supported formats: JPEG, PNG, WebP, HEIC, and HEIF.
- Browser batches are limited to 20 photos and 25 MB per photo.
- Upload links expire after five minutes.
- Stored photos expire after 365 days; change the lifecycle rule in `lib/photo-drop-stack.ts` if needed.
- The signing endpoint is public to keep event uploads frictionless. API throttling reduces abuse but is not authentication. For an untrusted audience, add an access code, Cognito, AWS WAF, and budget alarms before publishing the URL broadly.
- Review CloudWatch Lambda errors, API Gateway metrics, and S3 storage regularly during an event.
