import { getToken, setToken, clearToken } from './auth';

const BASE_URL = 'http://localhost:8080';

/**
 * Web 登录（用户名 + 密码）
 * 👉 只给 React / Web 用
 */
export const loginWeb = async () => {
  console.log('[loginWeb] 开始登录');

  const res = await fetch(`${BASE_URL}/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      username: 'admin',
      password: 'admin123'
    })
  });

  const data = await res.json();
  console.log('[loginWeb] 返回数据:', data);

  if (data.code !== 200 || !data.token) {
    throw new Error('Web 登录失败');
  }

  setToken(data.token);
  console.log('[loginWeb] 登录成功，有token:');

  return data.token;
};

/**
 * 统一 request
 */
export const request = async ({ url, method = 'GET', data }) => {
  const token = getToken();

  console.log('[request] 当前 token:', token, 'URL:', url);

  const res = await fetch(BASE_URL + url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {})
    },
    body: data ? JSON.stringify(data) : undefined
  });

  const result = await res.json();
  console.log('[request] 响应数据:', result);

  // token 失效（简单版，够你毕设用）
  if (result.code === 401) {
    console.warn('[request] token 失效，清除 token');
    clearToken();
  }

  return result;
};
