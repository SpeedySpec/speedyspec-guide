# The guide's static site. Build from the repository root, after `bun run guide all` (the site reads generated/,
# seams/ and content/, and refuses to build without the generated data):
#   docker build -f site/Dockerfile .
FROM oven/bun:1.3 AS build
WORKDIR /guide
COPY . .
RUN bun install --frozen-lockfile
RUN cd site && bun run build

FROM joseluisq/static-web-server:2
COPY --from=build /guide/site/dist /public
EXPOSE 80
CMD ["--port", "80", "--root", "/public"]
