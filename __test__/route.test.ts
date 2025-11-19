// __test__/route.test.ts
global.Request = require('node-fetch').Request;
global.Headers = require('node-fetch').Headers;
global.Response = require('node-fetch').Response;

// mock NextResponse.json
jest.mock('next/server', () => {
  const original = jest.requireActual('next/server');
  return {
    ...original,
    NextResponse: {
      json: (data: any, init?: any) => ({
        status: init?.status ?? 200,
        json: async () => {
          if (typeof Buffer !== 'undefined' && Buffer.isBuffer(data)) {
            try {
              return JSON.parse(data.toString());
            } catch {
              return undefined;
            }
          }
          if (typeof data === 'string') {
            try {
              return JSON.parse(data);
            } catch {
              return undefined;
            }
          }
          return data;
        },
      }),
    },
  };
});

import { POST } from '@/app/api/v1/chat/route';
import { NextRequest } from 'next/server';
import { LambdaClient, InvokeCommand } from '@aws-sdk/client-lambda';

// Mock AWS SDK
jest.mock('@aws-sdk/client-lambda', () => {
  return {
    LambdaClient: jest.fn().mockImplementation(() => ({
      send: jest.fn(),
    })),
    InvokeCommand: jest.fn(),
  };
});

const mockSend = (LambdaClient as jest.Mock).mock.results[0].value.send;

describe('POST /api/v1/chat', () => {
  it('should return 500 if Lambda returns no payload', async () => {
    mockSend.mockResolvedValueOnce({ Payload: undefined });

    const body = {
      message: 'hello',
      conversation_id: 'abc',
      sentence_id: '001',
    };

    const req = {
      json: async () => body,
    } as unknown as NextRequest;

    const res = await POST(req);
    const json = await res.json();

    console.log('res:', res, 'json:', json);

    expect(res.status).toBe(500);
    expect(json.error).toBe('Lambda response is empty');
  });

  it('should return response if Lambda returns payload', async () => {
    const payload = { reply: 'Hi!' };
    const lambdaResponse = {
      statusCode: 200,
      body: JSON.stringify(payload),
    };
    const buffer = Buffer.from(JSON.stringify(lambdaResponse));

    mockSend.mockResolvedValueOnce({ Payload: buffer });

    const body = {
      message: 'hi',
      conversation_id: 'xyz',
      sentence_id: '002',
    };

    const req = {
      json: async () => body,
    } as unknown as NextRequest;

    const res = await POST(req);
    const json = await res.json();

    console.log('res:', res, 'json:', json);

    expect(res.status).toBe(200);
    expect(json).toEqual(payload);
  });

  it('should handle Lambda response with body as object', async () => {
    const payload = { reply: 'Hi!' };
    const lambdaResponse = {
      statusCode: 200,
      body: payload,
    };
    const buffer = Buffer.from(JSON.stringify(lambdaResponse));

    mockSend.mockResolvedValueOnce({ Payload: buffer });

    const body = {
      message: 'hi',
      conversation_id: 'xyz',
      sentence_id: '003',
    };

    const req = {
      json: async () => body,
    } as unknown as NextRequest;

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual(payload);
  });

  it('should return 500 if Lambda throws error', async () => {
    mockSend.mockRejectedValueOnce(new Error('Lambda failed'));

    const body = {
      message: 'fail',
      conversation_id: 'err',
      sentence_id: '004',
    };

    const req = {
      json: async () => body,
    } as unknown as NextRequest;

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(500);
    expect(json.error).toBe('Lambda invocation failed');
  });

  it('should return 500 if POST throws synchronously', async () => {
    const req = {
      json: () => { throw new Error('sync error'); },
    } as unknown as NextRequest;

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(500);
    expect(json.error).toBe('Lambda invocation failed');
  });
});