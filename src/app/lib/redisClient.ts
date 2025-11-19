import Redis from "ioredis";

// dev 環境ではURLとパスワードを直書き（本番はSecrets Managerに移行）
export const redis = new Redis({
  host: `${process.env.REDIS_PRIMARY_ENDPOINT!}`,
  port: 6379,
  password: `${process.env.REDIS_SECRET!}`,
  tls: {}, // ElastiCacheで暗号化有効なら残す、無効なら削除
});

export const subscriber = new Redis({
  host:  `${process.env.REDIS_PRIMARY_ENDPOINT!}`,
  port: 6379,
  password: `${process.env.REDIS_SECRET!}`,
  tls: {},
});

// Redis接続エラーハンドリング
redis.on('error', (err: any) => {
  console.error('Redis接続エラー:', err.message);
});

subscriber.on('error', (err: any) => {
  console.error('Redis購読エラー:', err.message);
});

// 接続確認
redis.ping().then(() => {
  console.log('Redis接続成功');
}).catch((err: any) => {
  console.warn('Redis接続失敗:', err.message);
});