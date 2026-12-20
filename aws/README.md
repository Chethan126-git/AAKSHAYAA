# AAKSHAYAA — AWS Cloud Deployment Guide

AAKSHAYAA is architected for a serverless AWS stack while providing a clearly separated **Local Demonstration Mode** when AWS credentials are not yet configured. No AWS service is ever reported as connected unless the corresponding environment variables are configured and live SDK calls are active.

## Runtime Modes

1. **Local Demonstration Mode (Default in preview)**
   - Uses atomic file-backed persistence (`./data/aakshayaa-store.json`) with mutex serialization to mirror DynamoDB conditional writes.
   - Prevents duplicate volunteer assignments and quantity over-allocation atomically.
   - Uses server-side `scrypt` password hashing and HMAC-SHA256 bearer sessions in memory.
   - Runs a periodic in-process food safety monitor mirroring the EventBridge 10-minute Lambda schedule.
   - Stores uploaded food photos locally inside a confined `./uploads/` directory with strict MIME/size checks.

2. **Live AWS Mode**
   Configure the environment variables below (via server secrets or `.env`) to activate the official AWS SDK v3 adapters located in `/server/awsAdapters.ts`:
   - `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`
   - `COGNITO_USER_POOL_ID`, `COGNITO_CLIENT_ID` (Amazon Cognito)
   - `DYNAMODB_TABLE_USERS`, `DYNAMODB_TABLE_DONATIONS`, `DYNAMODB_TABLE_REQUESTS`, `DYNAMODB_TABLE_ALLOCATIONS`, `DYNAMODB_TABLE_DELIVERIES`, `DYNAMODB_TABLE_NOTIFICATIONS`, `DYNAMODB_TABLE_COMPLAINTS` (Amazon DynamoDB)
   - `S3_BUCKET_NAME` (Amazon S3 pre-signed upload URLs)
   - `SNS_TOPIC_ARN` (Amazon SNS notifications & deadline alerts)
   - `EVENTBRIDGE_BUS_NAME` (Amazon EventBridge deadline monitoring events)
   - `API_GATEWAY_URL` (Amazon API Gateway stage endpoint)

## Deploying Infrastructure via AWS SAM

```bash
sam validate --template-file aws/template.yaml
sam build --template-file aws/template.yaml
sam deploy --guided --stack-name aakshayaa-prod
```

## Deploying Frontend via AWS Amplify

Connect this repository in the AWS Amplify Console. Amplify automatically detects `aws/amplify.yml` and deploys the Vite build artifact (`dist/`).

## Required Demo Admin Setup

Admin accounts can never be publicly registered. Set `AAKSHAYAA_ADMIN_PASSCODE` in your server environment, or use the one-time **Admin Setup** form in the Admin sign-in view before deploying publicly.
