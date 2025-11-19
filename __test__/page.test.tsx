import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Home from "../src/app/page";

describe("Home ErrorDialog (minimal)", () => {
  afterEach(() => {
    jest.resetAllMocks();
    delete (global as any).fetch;
  });

  const hJson = { get: (k: string) => (k.toLowerCase() === "content-type" ? "application/json" : "") };
  const hText = { get: (_: string) => "" };

  function ok(res: any = {}) {
    return { ok: true, status: 200, headers: hJson, text: async () => "{}", ...res };
  }
  function noContent() {
    return { ok: true, status: 204, headers: hText, text: async () => "" };
  }

  function mockInitialKnowledgeOk() {
    (global.fetch as any) = jest.fn((url: string) => {
      if (url === "/api/v2/knowledge") {
        return Promise.resolve(ok({ text: async () => "[]" }));
      }
      if (url === "/api/v2/log") {
        return Promise.resolve(noContent());
      }
      return Promise.reject(new Error("Unexpected fetch call: " + url));
    });
  }

  function expectLastV2LogContaining(partial: Record<string, any>) {
    const calls = (global.fetch as jest.Mock).mock.calls.filter(
      ([url]) => url === "/api/v2/log"
    );
    expect(calls.length).toBeGreaterThan(0);

    const [, options] = calls[calls.length - 1];
    expect(options.method).toBe("POST");
    expect(typeof options.body).toBe("string");

    const payload = JSON.parse(options.body);
    expect(payload).toEqual(expect.objectContaining(partial));
  }

  it("should send error log to server for http 500 error", async () => {
    mockInitialKnowledgeOk();

    (global.fetch as any).mockImplementation((url: string) => {
      if (url === "/api/v2/knowledge") {
        return Promise.resolve(ok({ text: async () => "[]" }));
      }
      if (url === "/api/v2/conversation") {
        return Promise.resolve({
          ok: false,
          status: 500,
          headers: hJson,
          text: async () => JSON.stringify({ error: "server error" }),
        });
      }
      if (url === "/api/v2/log") {
        return Promise.resolve(noContent());
      }
      return Promise.reject(new Error("Unexpected fetch call: " + url));
    });

    render(<Home />);
    const input = await screen.findByPlaceholderText(/質問を入力してください/);
    fireEvent.change(input, { target: { value: "test error" } });
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });

    await waitFor(
      () => {
        expectLastV2LogContaining({
          errorCode: expect.any(String),
          message: expect.any(String),
        });
      },
      { timeout: 5000 }
    );
  });

  it("should send error log to server for unknown error", async () => {
    mockInitialKnowledgeOk();

    (global.fetch as any).mockImplementation((url: string) => {
      if (url === "/api/v2/knowledge") {
        return Promise.resolve(ok({ text: async () => "[]" }));
      }
      if (url === "/api/v2/conversation") {
        return Promise.reject(new Error("Unexpected error"));
      }
      if (url === "/api/v2/log") {
        return Promise.resolve(noContent());
      }
      return Promise.reject(new Error("Unexpected fetch call: " + url));
    });

    render(<Home />);
    const input = await screen.findByPlaceholderText(/質問を入力してください/);
    fireEvent.change(input, { target: { value: "test error" } });
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });

    await waitFor(
      () => {
        expectLastV2LogContaining({
          errorCode: expect.any(String),
          message: expect.any(String),
        });
      },
      { timeout: 5000 }
    );
  });

  it("should call checkqaquery API before conversation API", async () => {
    // First, set up the initial state with knowledge loading
    (global.fetch as any) = jest.fn();
    
    (global.fetch as any).mockImplementationOnce(() => 
      Promise.resolve(ok({ text: async () => "[]" })) // knowledge API
    );
    
    (global.fetch as any).mockImplementationOnce(() => 
      Promise.resolve(ok({ text: async () => JSON.stringify({ message: "QA check completed" }) })) // checkqaquery API
    );
    
    (global.fetch as any).mockImplementationOnce(() => 
      Promise.resolve(ok({ text: async () => JSON.stringify({ message: "Conversation response", message_id: "msg-123" }) })) // conversation API
    );
    
    (global.fetch as any).mockImplementationOnce(() => 
      Promise.resolve(noContent()) // log API
    );

    render(<Home />);
    
    // Wait for initial knowledge loading
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    const input = await screen.findByPlaceholderText(/質問を入力してください/);
    fireEvent.change(input, { target: { value: "test message" } });
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });

    // Wait for all API calls
    await waitFor(() => {
      // Should have 4 calls: knowledge, checkqaquery, conversation, log
      expect(global.fetch).toHaveBeenCalledTimes(4);
    }, { timeout: 10000 });

    // Check the order of API calls
    const calls = (global.fetch as jest.Mock).mock.calls;
    expect(calls[0][0]).toBe("/api/v2/knowledge");
    expect(calls[1][0]).toBe("/api/v2/checkqaquery");
    expect(calls[2][0]).toBe("/api/v2/conversation");
  }, 15000);
});