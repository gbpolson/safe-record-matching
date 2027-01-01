// A static site: each visitor's changes stay in their own browser, so nobody
// can spoil the demo for the next person and there is no server to keep up.
export default {
  output: 'export',
  trailingSlash: true,
  basePath: process.env.BASE_PATH || '',
};
