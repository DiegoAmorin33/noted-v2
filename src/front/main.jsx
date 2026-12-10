import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/tailwind.css';
import './index.css';
import { RouterProvider } from "react-router-dom";
import { router } from "./routes";
import { StoreProvider } from './hooks/useGlobalReducer';
import "bootstrap/dist/js/bootstrap.bundle.min.js";
import { GoogleOAuthProvider } from '@react-oauth/google';
import { MotionConfig } from 'motion/react';
import { installSessionInterceptor } from './session';
import { applyTheme, followSystemTheme, getInitialTheme } from './hooks/useTheme';

installSessionInterceptor();

// El tema se aplica antes de pintar la app para que no parpadee en claro.
applyTheme(getInitialTheme());
followSystemTheme();

const GOOGLE_CLIENT_ID = "413075624594-02qpect45v5o3uarjnkr42ldob11s4lk.apps.googleusercontent.com";

const Main = () => {
    return (
        <React.StrictMode>
            {/* reducedMotion="user": si la persona activó "reducir movimiento"
                en su sistema, Motion desactiva las animaciones de posición,
                escala y layout (mantiene las de opacidad). */}
            <MotionConfig reducedMotion="user">
                <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
                    <StoreProvider>
                        <RouterProvider router={router} />
                    </StoreProvider>
                </GoogleOAuthProvider>
            </MotionConfig>
        </React.StrictMode>
    );
};

ReactDOM.createRoot(document.getElementById('root')).render(<Main />);
