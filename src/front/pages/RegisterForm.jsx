import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import useGlobalReducer from "../hooks/useGlobalReducer";
import { AuthCard, GoogleSection } from "../components/AuthCard";
import Turnstile, { TURNSTILE_SITE_KEY } from "../components/Turnstile";
import { Field, Notice } from "../ui/Field";
import { btnPrimary, textLink } from "../ui/styles";
import { toast } from "../ui/toast";
import { USERNAME_RULES, usernameError } from "../lib/usernames";

const RegisterForm = () => {
  const { actions } = useGlobalReducer();
  const navigate = useNavigate();

  const [user, setUser] = useState({ first_name: "", last_name: "", username: "", email: "", password: "" });
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);

  const handleChange = (event) => {
    setUser({ ...user, [event.target.name]: event.target.value });
  };

  const handleUserSubmit = async (event) => {
    event.preventDefault();
    setError("");

    const nameError = usernameError(user.username.trim());
    if (nameError) {
      setError(nameError);
      return;
    }
    if (user.password !== confirmPassword) {
      setError("Las contraseñas no coinciden");
      return;
    }
    if (user.password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres");
      return;
    }
    if (TURNSTILE_SITE_KEY && !captchaToken) {
      setError("Completa la verificación anti-bots antes de registrarte");
      return;
    }

    setSending(true);
    try {
      const signupSuccess = await actions.signup({ ...user, username: user.username.trim(), captcha_token: captchaToken });
      if (signupSuccess) {
        const token = localStorage.getItem("token");
        await actions.getUser(token);
        toast.success("¡Cuenta creada! Bienvenido a Noted");
        navigate("/profile");
      }
    } catch (err) {
      setError(err.message);
      // El token del captcha ya se ha gastado: pedimos uno nuevo.
      setCaptchaReset((n) => n + 1);
    } finally {
      setSending(false);
    }
  };

  const handleGoogleLogin = async (credentialResponse) => {
    try {
      const success = await actions.loginWithGoogle(credentialResponse.credential);
      if (success) {
        toast.success("Cuenta creada con Google");
        navigate("/profile");
      } else {
        setError("Error iniciando sesión con Google");
      }
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AuthCard
      title="Crea tu cuenta"
      subtitle="Comparte tus notas con la comunidad"
      footer={
        <>
          ¿Ya tienes una cuenta?{" "}
          <Link to="/login" className={textLink}>
            Inicia sesión aquí
          </Link>
        </>
      }
    >
      <form onSubmit={handleUserSubmit} noValidate>
        {error && <Notice>{error}</Notice>}
        <div className="tw:grid tw:grid-cols-1 tw:gap-x-3 tw:sm:grid-cols-2">
          <Field label="Nombre" name="first_name" autoComplete="given-name" maxLength={100} value={user.first_name} onChange={handleChange} required />
          <Field label="Apellido" name="last_name" autoComplete="family-name" maxLength={100} value={user.last_name} onChange={handleChange} required />
        </div>
        {/* autoComplete="off": con "username" el navegador rellenaba aquí tu email
            y acababa saliendo como autor de las notas. */}
        <Field label="Nombre de usuario" name="username" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={20} hint={USERNAME_RULES} value={user.username} onChange={handleChange} required />
        <Field label="Correo electrónico" name="email" type="email" autoComplete="email" maxLength={120} value={user.email} onChange={handleChange} required />
        <Field label="Contraseña" name="password" type="password" autoComplete="new-password" maxLength={128} hint="Mínimo 8 caracteres" value={user.password} onChange={handleChange} required />
        <Field label="Confirmar contraseña" type="password" autoComplete="new-password" maxLength={128} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />

        <Turnstile onToken={setCaptchaToken} onError={setError} resetKey={captchaReset} />

        <button type="submit" className={`${btnPrimary} tw:mt-2 tw:w-full`} disabled={sending}>
          {sending ? "Creando cuenta…" : "Registrarme"}
        </button>
      </form>
      <GoogleSection onSuccess={handleGoogleLogin} onError={() => setError("Error iniciando sesión con Google")} text="signup_with" />
    </AuthCard>
  );
};

export default RegisterForm;
