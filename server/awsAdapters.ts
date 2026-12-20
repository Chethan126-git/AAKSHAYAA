import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import { CognitoIdentityProviderClient, AdminAddUserToGroupCommand } from '@aws-sdk/client-cognito-identity-provider';
import { hasAwsCredentials } from './awsConfig.ts';
import type { UserRole } from './types.ts';

function getRegion(): string {
  return process.env.AWS_REGION || 'us-east-1';
}

export class AwsAdapters {
  private dynamo: DynamoDBDocumentClient | null = null;
  private s3: S3Client | null = null;
  private sns: SNSClient | null = null;
  private eb: EventBridgeClient | null = null;
  private cognito: CognitoIdentityProviderClient | null = null;

  private getDynamo(): DynamoDBDocumentClient | null {
    if (!hasAwsCredentials() || !process.env.DYNAMODB_TABLE_DONATIONS) return null;
    if (!this.dynamo) {
      this.dynamo = DynamoDBDocumentClient.from(new DynamoDBClient({ region: getRegion() }));
    }
    return this.dynamo;
  }

  private getS3(): S3Client | null {
    if (!hasAwsCredentials() || !process.env.S3_BUCKET_NAME) return null;
    if (!this.s3) {
      this.s3 = new S3Client({ region: getRegion() });
    }
    return this.s3;
  }

  private getSns(): SNSClient | null {
    if (!hasAwsCredentials() || !process.env.SNS_TOPIC_ARN) return null;
    if (!this.sns) {
      this.sns = new SNSClient({ region: getRegion() });
    }
    return this.sns;
  }

  private getEventBridge(): EventBridgeClient | null {
    if (!hasAwsCredentials() || !process.env.EVENTBRIDGE_BUS_NAME) return null;
    if (!this.eb) {
      this.eb = new EventBridgeClient({ region: getRegion() });
    }
    return this.eb;
  }

  private getCognito(): CognitoIdentityProviderClient | null {
    if (!hasAwsCredentials() || !process.env.COGNITO_USER_POOL_ID) return null;
    if (!this.cognito) {
      this.cognito = new CognitoIdentityProviderClient({ region: getRegion() });
    }
    return this.cognito;
  }

  async putDynamoItem(tableEnvKey: string, pk: string, item: Record<string, unknown>): Promise<boolean> {
    const client = this.getDynamo();
    const tableName = process.env[tableEnvKey];
    if (!client || !tableName) return false;
    await client.send(
      new PutCommand({
        TableName: tableName,
        Item: { pk, ...item },
      })
    );
    return true;
  }

  /**
   * Conditional write pattern for atomic volunteer claim in DynamoDB.
   * Ensures only one volunteer can transition AVAILABLE -> ACCEPTED.
   */
  async claimDeliveryConditional(deliveryId: string, volunteerId: string, volunteerName: string): Promise<boolean> {
    const client = this.getDynamo();
    const tableName = process.env.DYNAMODB_TABLE_DELIVERIES;
    if (!client || !tableName) return false;
    await client.send(
      new UpdateCommand({
        TableName: tableName,
        Key: { pk: deliveryId },
        UpdateExpression: 'SET #status = :accepted, volunteerId = :vid, volunteerName = :vname, updatedAt = :now',
        ConditionExpression: '#status = :available AND attribute_not_exists(volunteerId)',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: {
          ':accepted': 'ACCEPTED',
          ':available': 'AVAILABLE',
          ':vid': volunteerId,
          ':vname': volunteerName,
          ':now': new Date().toISOString(),
        },
      })
    );
    return true;
  }

  async createPresignedUploadUrl(
    key: string,
    contentType: string
  ): Promise<{ mode: 's3' | 'local_demo'; uploadUrl?: string; publicUrl?: string; key: string }> {
    const s3 = this.getS3();
    const bucket = process.env.S3_BUCKET_NAME;
    if (!s3 || !bucket) {
      return { mode: 'local_demo', key };
    }
    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType,
      ServerSideEncryption: 'AES256',
    });
    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });
    const publicUrl = `https://${bucket}.s3.${getRegion()}.amazonaws.com/${key}`;
    return { mode: 's3', uploadUrl, publicUrl, key };
  }

  async publishNotification(subject: string, message: string, eventType: string): Promise<boolean> {
    const sns = this.getSns();
    const topicArn = process.env.SNS_TOPIC_ARN;
    if (!sns || !topicArn) return false;
    await sns.send(
      new PublishCommand({
        TopicArn: topicArn,
        Subject: `[AAKSHAYAA] ${subject}`.slice(0, 100),
        Message: JSON.stringify({ eventType, subject, message, timestamp: new Date().toISOString() }),
      })
    );
    return true;
  }

  async emitSafetyEvent(detailType: string, detail: Record<string, unknown>): Promise<boolean> {
    const eb = this.getEventBridge();
    const bus = process.env.EVENTBRIDGE_BUS_NAME;
    if (!eb || !bus) return false;
    await eb.send(
      new PutEventsCommand({
        Entries: [
          {
            EventBusName: bus,
            Source: 'aakshayaa.food-safety',
            DetailType: detailType,
            Detail: JSON.stringify(detail),
          },
        ],
      })
    );
    return true;
  }

  async assignCognitoGroup(username: string, role: UserRole): Promise<boolean> {
    const cognito = this.getCognito();
    const userPoolId = process.env.COGNITO_USER_POOL_ID;
    if (!cognito || !userPoolId) return false;
    await cognito.send(
      new AdminAddUserToGroupCommand({
        UserPoolId: userPoolId,
        Username: username,
        GroupName: role,
      })
    );
    return true;
  }
}

export const awsAdapters = new AwsAdapters();
