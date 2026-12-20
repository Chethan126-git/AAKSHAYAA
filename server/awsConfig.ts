export interface AwsServiceStatus {
  service: string;
  role: string;
  mode: 'configured' | 'local_demo';
  requiredEnv: string[];
  missingEnv: string[];
  resource?: string;
}

export function hasAwsCredentials(): boolean {
  return Boolean(
    process.env.AWS_REGION &&
      ((process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) ||
        process.env.AWS_CONTAINER_CREDENTIALS_RELATIVE_URI ||
        process.env.AWS_WEB_IDENTITY_TOKEN_FILE)
  );
}

export function getAwsServicesStatus(): {
  overallMode: 'hybrid' | 'live_aws' | 'local_demo';
  region: string | null;
  services: AwsServiceStatus[];
} {
  const creds = hasAwsCredentials();
  const check = (
    service: string,
    role: string,
    requiredEnv: string[],
    resource?: string
  ): AwsServiceStatus => {
    const missingEnv = requiredEnv.filter((k) => !process.env[k]?.trim());
    const isConfigured = missingEnv.length === 0 && creds;
    return {
      service,
      role,
      mode: isConfigured ? 'configured' : 'local_demo',
      requiredEnv,
      missingEnv: creds ? missingEnv : ['AWS_REGION', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', ...missingEnv].filter((v, i, a) => a.indexOf(v) === i),
      resource: isConfigured ? resource : undefined,
    };
  };

  const services: AwsServiceStatus[] = [
    check(
      'Amazon Cognito',
      'User identity, registration, login & role groups (DONOR, RECIPIENT, VOLUNTEER, ADMIN)',
      ['COGNITO_USER_POOL_ID', 'COGNITO_CLIENT_ID'],
      process.env.COGNITO_USER_POOL_ID
    ),
    check(
      'Amazon DynamoDB',
      'NoSQL persistence for users, donations, requests, allocations, deliveries & atomic claims',
      ['DYNAMODB_TABLE_DONATIONS', 'DYNAMODB_TABLE_USERS'],
      process.env.DYNAMODB_TABLE_DONATIONS
    ),
    check(
      'Amazon S3',
      'Food photographs & organisation verification documents via pre-signed URLs',
      ['S3_BUCKET_NAME'],
      process.env.S3_BUCKET_NAME
    ),
    check(
      'Amazon SNS',
      'Donation alerts, allocation updates, volunteer dispatch notices & deadline warnings',
      ['SNS_TOPIC_ARN'],
      process.env.SNS_TOPIC_ARN
    ),
    check(
      'Amazon EventBridge',
      'Scheduled 10-minute food safety deadline monitoring & automated expiry workflows',
      ['EVENTBRIDGE_BUS_NAME'],
      process.env.EVENTBRIDGE_BUS_NAME
    ),
    check(
      'AWS Lambda & API Gateway',
      'REST endpoints & serverless handlers defined in aws/template.yaml',
      ['API_GATEWAY_URL'],
      process.env.API_GATEWAY_URL
    ),
    {
      service: 'AWS Amplify',
      role: 'Frontend CI/CD hosting & build pipeline configured via aws/amplify.yml',
      mode: process.env.AWS_APP_ID ? 'configured' : 'local_demo',
      requiredEnv: ['AWS_APP_ID'],
      missingEnv: process.env.AWS_APP_ID ? [] : ['AWS_APP_ID (set automatically on Amplify Hosting)'],
      resource: process.env.AWS_APP_ID || undefined,
    },
  ];

  const liveCount = services.filter((s) => s.mode === 'configured').length;
  const overallMode = liveCount === services.length ? 'live_aws' : liveCount > 0 ? 'hybrid' : 'local_demo';

  return {
    overallMode,
    region: process.env.AWS_REGION || null,
    services,
  };
}
