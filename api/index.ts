import 'dotenv/config';
import type { IncomingMessage, ServerResponse } from 'http';
import { createApp } from '../src/server/app.ts';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    const app = await createApp();
    return app(req as any, res as any);
  } catch (error) {
    console.error('Vercel API handler error:', error);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          error: 'تعذر تشغيل خدمة الخادم حالياً، يرجى التحقق من إعدادات قاعدة البيانات والمتغيرات.',
        })
      );
    }
  }
}
