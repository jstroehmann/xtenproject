#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { PhotoDropStack } from '../lib/photo-drop-stack.js';
const app = new cdk.App();
new PhotoDropStack(app, 'PhotoDropStack', { env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION } });
