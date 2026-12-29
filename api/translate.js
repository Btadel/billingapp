import { handleTranslateRequest } from '../server/translate.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.statusCode = 405;
    return res.end();
  }
  return handleTranslateRequest(req.body, process.env, res);
}
