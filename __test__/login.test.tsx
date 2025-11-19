import { GET } from "../src/app/saml/login/route";

// mock next/server

jest.mock("next/server", () => {
  class MockNextResponse {
    status: number;
    headers: any;
    body: any;

    constructor(body?: any, init?: { status?: number; headers?: any }) {
      this.body = body;
      this.status = init?.status ?? 200;
      this.headers = init?.headers ?? {};
    }

    static redirect(url: string) {
      return new MockNextResponse(null, { status: 307, headers: { get: (key: string) => (key === "location" ? url : null) } });
    }

    static json(body: any, init?: { status?: number; headers?: any }) {
      return new MockNextResponse(body, init);
    }

    text() {
      return Promise.resolve(typeof this.body === "string" ? this.body : "");
    }

    json() {
      return Promise.resolve(typeof this.body === "object" ? this.body : {});
    }

    get headersGet() {
      return (key: string) => this.headers[key.toLowerCase()] ?? null;
    }
  }

  return { NextResponse: MockNextResponse };
});

// mock uuid

jest.mock("uuid", () => ({ v4: () => "mock-uuid" }));

// mock ssoErrorHandler

jest.mock("../src/app/lib/ssoErrorHandler", () => ({

  renderSSOErrorPage: jest.fn().mockReturnValue("<html>error</html>"),

}));

// mock logger

jest.mock("../src/app/lib/logger", () => ({

  logger: {

    error: jest.fn(),

    info: jest.fn(),

  },

}));

describe("GET /api/saml/login", () => {

  const praiseWebUrl = "https://praise.example.com";

  const entraTenantId = "mock-tenant";

  beforeEach(() => {

    process.env.PRAISE_WEB_URL = praiseWebUrl;

    process.env.ENTRA_TENANT_ID = entraTenantId;

    jest.resetModules();

  });

  test("if userId is present in cookie → should redirect to root ", async () => {

    const req = {

      cookies: {

        get: jest.fn().mockReturnValue( { name: 'userId', value: 'u123456'} ),

      },

      nextUrl: { pathname: "/api/saml/login" },

    } as any;

    const res = await GET(req);

    expect(res.status).toBe(307);

    expect(res.headers.get("location")).toBe(praiseWebUrl);

  });

  test("if userId not present in cookie and fetch saml request OK → redirect to Entra login", async () => {

    global.fetch = jest.fn().mockResolvedValue({

      ok: true,

      status: 200,

    });

    const req = {

      cookies: {

        get: jest.fn().mockReturnValue(undefined),

      },

      nextUrl: { pathname: "/api/saml/login" },

      url: "https://praise-dev.prudential.com/api/saml/login",

    } as any;

    const res = await GET(req);

    expect(res.status).toBe(307);

    expect(res.headers.get("location")).toContain(

      `https://login.microsoftonline.com/${entraTenantId}/saml2?SAMLRequest=`

    );

  });

  test("if userId not present in cookie and fetch saml request not OK → return error page", async () => {

    global.fetch = jest.fn().mockResolvedValue({

      ok: false,

      status: 500,

      text: async () => "mock error",

    });

    const req = {

      cookies: {

        get: jest.fn().mockReturnValue(undefined),

      },

      nextUrl: { pathname: "/api/saml/login" },

    } as any;

    const res = await GET(req);

    expect(res.status).toBe(500);

    expect(await res.text()).toContain("error");

  });

});

 