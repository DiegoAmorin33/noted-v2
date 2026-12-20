import React, { useState } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import useGlobalReducer from "../hooks/useGlobalReducer";
import { AuthCard, GoogleSection } from "../components/AuthCard";
import { Field, Notice } from "../ui/Field";
import { btnGhost, btnPrimary, textLink } from "../ui/styles";
import { toast } from "../ui/toast";
import { LoadingButton } from "../ui/LoadingButton";
import { startGuest } from "../lib/guest";

const LoginForm = () => {
  const { actions } = useGlobalReducer();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionExpired = searchParams.get("expired") === "1";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const handleLogin = async (event) => {
    event.preventDefault();
    setError("");
    if (!email || !password) {
      setError("El correo y la contraseña son obligatorios");
      return;
    }

    setSending(true);
    try {
      const loggedIn = await actions.login(email, password);
      if (loggedIn) {
        const token = localStorage.getItem("token");
        await actions.getUser(token);
        toast.success("¡Hola de nuevo!");
        navigate("/profile");
      } else {
        setError("Email o contraseña inválidos");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleGoogleLogin = async (credentialResponse) => {
    try {
      const success = await actions.loginWithGoogle(credentialResponse.credential);
      if (success) {
        toast.success("Sesión iniciada con Google");
        navigate("/profile");
      } else {
        setError("Error iniciando sesión con Google");
      }
    } catch (err) {
      setError(err.message);
    }
  };

  // Invitado: entra a ver notas y perfiles sin cuenta (solo lectura).
  const handleGuest = () => {
    startGuest();
    toast.info("Modo invitado: puedes ver notas y perfiles. Para votar, comentar o publicar, crea una cuenta.");
    navigate("/");
  };

  return (
    <AuthCard
      title="Bienvenido de nuevo"
      subtitle="Ingresa para continuar"
      footer={
        <>
          ¿No tienes una cuenta?{" "}
          <Link to="/RegisterForm" className={textLink}>
            Regístrate aquí
          </Link>
        </>
      }
    >
      {sessionExpired && (
        <Notice kind="warning">Tu sesión ha caducado. Vuelve a iniciar sesión para continuar.</Notice>
      )}
      <form onSubmit={handleLogin} noValidate>
        {error && <Notice>{error}</Notice>}
        <Field label="Correo electrónico" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Field label="Contraseña" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <LoadingButton type="submit" className={`${btnPrimary} tw:mt-2 tw:w-full`} loading={sending} loadingText="Entrando…">
          Entrar
        </LoadingButton>
      </form>
      <GoogleSection onSuccess={handleGoogleLogin} onError={() => setError("Error iniciando sesión con Google")} text="signin_with" />
      <div className="tw:mt-6 tw:border-0 tw:border-t tw:border-solid tw:border-gray-200 tw:pt-6 tw:text-center tw:dark:border-night-800">
        <p className="tw:m-0 tw:mb-3 tw:text-sm tw:text-gray-600 tw:dark:text-gray-300">¿Solo quieres echar un vistazo?</p>
        <button type="button" onClick={handleGuest} className={`${btnGhost} tw:w-full`}>
          Entrar como invitado
        </button>
      </div>
    </AuthCard>
  );
};

export default LoginForm;
