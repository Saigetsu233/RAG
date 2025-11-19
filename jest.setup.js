// jest.setup.js
window.HTMLElement.prototype.scrollIntoView = function () {};
require("@testing-library/jest-dom/extend-expect");

// Mock react-markdown and related libraries
jest.mock('react-markdown', () => {
  return function ReactMarkdown({ children }) {
    return children;
  };
});

jest.mock('remark-gfm', () => {
  return function remarkGfm() {
    return null;
  };
});

jest.mock('rehype-raw', () => {
  return function rehypeRaw() {
    return null;
  };
});