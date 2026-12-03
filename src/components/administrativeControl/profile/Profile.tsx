import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Profile.css";

const API_URL = process.env.REACT_APP_API_URL;

// Ajuste para o endpoint real do seu back-end
const PROFILE_ENDPOINT = `${API_URL}/user/profile`;

// Campos que o back-end devolve
interface UserProfile {
  name: string;
  email: string;
}

async function fetchProfile(): Promise<UserProfile> {
  const response = await fetch(PROFILE_ENDPOINT);

  if (!response.ok) {
    throw new Error(`Erro ${response.status} ao buscar o perfil`);
  }

  return response.json();
}

// Iniciais do nome para o avatar: "Ravik Ferreira" -> "RF"
function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function Profile() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadProfile() {
    setLoading(true);
    setError(null);
    try {
      setProfile(await fetchProfile());
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Erro ao buscar o perfil");
    } finally {
      setLoading(false);
    }
  }

  // Roda uma vez, quando a página abre
  useEffect(() => {
    loadProfile();
  }, []);

  return (
    <main className="profile-page">
      <section className="profile-card">
        {loading && <p className="profile-page-message">Carregando perfil...</p>}

        {error && (
          <div className="profile-page-message">
            <p className="profile-page-error">{error}</p>
            <button type="button" className="profile-btn-retry" onClick={loadProfile}>
              Tentar novamente
            </button>
          </div>
        )}

        {!loading && !error && profile && (
          <>
            <div className="profile-avatar">{getInitials(profile.name) || "👤"}</div>

            <h1 className="profile-name">{profile.name}</h1>

            <ul className="profile-info">
              <li className="profile-info-item">
                <span className="profile-info-label">Nome</span>
                <span className="profile-info-value">{profile.name}</span>
              </li>

              <li className="profile-info-item">
                <span className="profile-info-label">E-mail</span>
                <span className="profile-info-value">{profile.email}</span>
              </li>
            </ul>
          </>
        )}

        <button type="button" className="profile-btn-back" onClick={() => navigate(-1)}>
          ← Voltar
        </button>
      </section>
    </main>
  );
}

export default Profile;
