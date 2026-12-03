
// Serviço de autenticação do front-end
// Guarda o token JWT, faz login/logout e envia o token em todas as requisições.

// Microsserviço de autenticação (porta 8087).
const AUTH_URL = process.env.REACT_APP_AUTH_URL ?? "http://localhost:8087";

const LOGIN_ENDPOINT = `${AUTH_URL}/api/v1/auth/authenticate`;

// Chaves utilizadas no localStorage
const TOKEN_KEY = "token";
const ROLE_KEY = "role";
const ID_KEY = "idShopping";

export interface LoginData {
  email: string;
  password: string;
}

// Conteúdo do token (payload do JWT)
interface TokenPayload {
  id?: string | number;
  idShopping?: string | number;
  sub?: string;
  userName?: string;
  roles?: string[];
  exp?: number;
}

/* ------------------------------ Token ---------------------------------- */

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getRole(): string | null {
  return localStorage.getItem(ROLE_KEY) || null;
}

// Retorna o ID do usuário logado
export function getUserId(): string | null {
  return localStorage.getItem(ID_KEY) || null;
}

// Retorna o ID diretamente do localStorage ou do JWT
export function getLoggedUserId(): string | null {
  const savedId = getUserId();

  if (savedId) return savedId;

  const token = getToken();
  if (!token) return null;

  const payload = decodeToken(token);

  const userId = payload?.idShopping ?? payload?.id;

  return userId != null ? String(userId) : null;
}

function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ROLE_KEY);
  localStorage.removeItem(ID_KEY);
}

// Lê o payload do JWT
export function decodeToken(token: string): TokenPayload | null {
  try {
    const payload = token.split(".")[1];

    if (!payload) return null;

    // JWT utiliza Base64 URL-safe
    const base64 = payload
      .replace(/-/g, "+")
      .replace(/_/g, "/");

    const json = atob(base64);

    return JSON.parse(json);
  } catch {
    return null;
  }
}

// Verifica se o token existe e não expirou
export function isAuthenticated(): boolean {
  const token = getToken();

  if (!token) return false;

  const payload = decodeToken(token);

  if (!payload) {
    clearSession();
    return false;
  }

  if (payload.exp && payload.exp * 1000 < Date.now()) {
    clearSession();
    return false;
  }

  return true;
}

/* --------------------------- Login / Logout ----------------------------- */

// Realiza login e salva token, role e ID do usuário
export async function login(data: LoginData): Promise<string | null> {
  const response = await fetch(LOGIN_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  if (response.status === 401 || response.status === 403) {
    throw new Error("E-mail ou senha inválidos");
  }

  if (!response.ok) {
    throw new Error(`Erro ${response.status} ao fazer login`);
  }

  const body = await response.json();

  // Token retornado pelo backend
  const token: string | undefined = body.accessToken ?? body.token;

  if (!token) {
    throw new Error("O servidor não retornou o token");
  }

  const payload = decodeToken(token);

  if (!payload) {
    throw new Error("O token retornado pelo servidor é inválido");
  }

  // Recupera a role
  const role = payload.roles?.[0] ?? null;

  // Recupera o ID do usuário
  const userId = body.idShopping ?? body.id ?? payload.idShopping ?? payload.id;

  if (userId == null) {
    throw new Error("O servidor não retornou o ID do usuário");
  }

  // Salva os dados da sessão
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(ROLE_KEY, role ?? "");
  localStorage.setItem(ID_KEY, String(userId));

  return role;
}

// Encerra a sessão
export function logout() {
  clearSession();
}

/* --------------------- fetch com token automático ----------------------- */

// Utiliza o token automaticamente nas requisições autenticadas
export async function authFetch(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const token = getToken();

  const headers = new Headers(options.headers);

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  // Token inválido ou expirado
  if (response.status === 401) {
    clearSession();
    window.location.href = "/";
  }

  return response;
}
