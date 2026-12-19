import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import {
  AUTH_TOKEN_KEY,
  apiRequest,
  clearAuthSession,
  getAuthToken,
} from '../services/api'

export type AuthUser = {
  id: string
  name: string
  email: string
  avatar_url: string | null
}

type AuthTokenResponse = {
  access_token: string
  token_type: string
  user: AuthUser
}

type AuthContextValue = {
  user: AuthUser | null
  token: string | null
  loading: boolean
  login: (email: string, password: string) => Promise<AuthUser>
  register: (name: string, email: string, password: string) => Promise<AuthUser>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

function saveToken(token: string): void {
  localStorage.setItem(AUTH_TOKEN_KEY, token)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [token, setToken] = useState<string | null>(() => getAuthToken())
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const savedToken = getAuthToken()

    if (!savedToken) {
      setLoading(false)
      return
    }

    apiRequest<AuthUser>('/api/auth/me')
      .then((restoredUser) => {
        if (!cancelled) setUser(restoredUser)
      })
      .catch(() => {
        if (!cancelled) clearAuthSession()
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null)
      setToken(null)

      const path = `${window.location.pathname}${window.location.search}`
      if (!path.startsWith('/login') && !path.startsWith('/register')) {
        sessionStorage.setItem('roomly.redirectAfterLogin', path)
      }
      window.location.assign('/login')
    }

    window.addEventListener('roomly:unauthorized', handleUnauthorized)
    return () =>
      window.removeEventListener('roomly:unauthorized', handleUnauthorized)
  }, [])

  const completeAuthentication = useCallback(
    (response: AuthTokenResponse) => {
      saveToken(response.access_token)
      setToken(response.access_token)
      setUser(response.user)
      return response.user
    },
    [],
  )

  const login = useCallback(
    async (email: string, password: string) => {
      const response = await apiRequest<AuthTokenResponse>('/api/auth/login', {
        method: 'POST',
        body: { email, password },
        handleUnauthorized: false,
      })
      return completeAuthentication(response)
    },
    [completeAuthentication],
  )

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const response = await apiRequest<AuthTokenResponse>(
        '/api/auth/register',
        {
          method: 'POST',
          body: { name, email, password },
        },
      )
      return completeAuthentication(response)
    },
    [completeAuthentication],
  )

  const logout = useCallback(() => {
    clearAuthSession()
    setToken(null)
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, token, loading, login, register, logout }),
    [user, token, loading, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
