# Slim zero-dependency Node.js 22 Alpine container for Glama, Smithery & Docker MCP clients
FROM node:22-alpine

LABEL org.opencontainers.image.title="tlproject-intel-mcp"
LABEL org.opencontainers.image.description="Zero-config E-Commerce, SEO, GMC Compliance & Chrome Web Store Intelligence MCP Server"
LABEL org.opencontainers.image.url="https://tlprojectlab.xyz/tools/"
LABEL org.opencontainers.image.source="https://github.com/AzureSkyProject/tlproject-intel-mcp"
LABEL org.opencontainers.image.licenses="MIT"
LABEL io.modelcontextprotocol.server.name="io.github.AzureSkyProject/tlproject-intel-mcp"

WORKDIR /app

# Zero external npm runtime dependencies — copy package metadata and ESM sources directly
COPY package.json server.json glama.json smithery.yaml LICENSE README.md ./
COPY src ./src

# Run as unprivileged node user for container security best practices
USER node

ENV NODE_ENV=production

ENTRYPOINT ["node", "src/cli.js"]
