export default function applyCors(res, methodsOrOptions = 'GET', headers = 'Content-Type', origin = '*') {
  const options = typeof methodsOrOptions === 'object' && methodsOrOptions !== null
    ? methodsOrOptions
    : { methods: methodsOrOptions, headers, origin };

  const allowMethods = Array.isArray(options.methods)
    ? options.methods.join(', ')
    : options.methods ?? 'GET';

  const allowHeaders = Array.isArray(options.headers)
    ? options.headers.join(', ')
    : options.headers ?? 'Content-Type';

  const allowOrigin = options.origin ?? '*';

  res.setHeader('Access-Control-Allow-Origin', allowOrigin);
  res.setHeader('Access-Control-Allow-Methods', allowMethods);
  res.setHeader('Access-Control-Allow-Headers', allowHeaders);

  return res;
}
