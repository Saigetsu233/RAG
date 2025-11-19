module.exports = {
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.js"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    "\\.(css|less|scss|sass)$": "identity-obj-proxy"
  },
  transform: {
    "^.+\\.(ts|tsx)$": ["ts-jest", { tsconfig: "tsconfig.jest.json" }],
    "^.+\\.jsx?$": "babel-jest"
  },
  transformIgnorePatterns: [
    "/node_modules/(?!react-markdown|remark-gfm|unist-util-is|unist-util-visit|unist-util-visit-parents|micromark|micromark-util|decode-named-character-reference|character-entities|mdast-util|remark-parse|remark-rehype|space-separated-tokens|vfile|web-namespaces|zwitch|bail|is-plain-obj|trough|unified|nanoid)"
  ],
  testMatch: ["**/__test__/**/*.[jt]s?(x)"],
  moduleFileExtensions: ["ts", "tsx", "js", "jsx", "json", "node"]
};