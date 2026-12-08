import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { RouterProvider } from "react-router-dom";
import { router } from "./routes";
import { StoreProvider } from './hooks/useGlobalReducer';
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap/dist/js/bootstrap.bundle.min.js";
import { GoogleOAuthProvider } from '@react-oauth/google';
import { installSessionInterceptor } from './session';

installSessionInterceptor();

const GOOGLE_CLIENT_ID = "413075624594-02qpect45v5o3uarjnkr42ldob11s4lk.apps.googleusercontent.com";

const Main = () => {
    return (
        <React.StrictMode>
            <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
                <StoreProvider>
                    <RouterProvider router={router} />
                </StoreProvider>
            </GoogleOAuthProvider>
        </React.StrictMode>
    );
};

ReactDOM.createRoot(document.getElementById('root')).render(<Main />);
