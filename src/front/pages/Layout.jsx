import { Outlet, ScrollRestoration } from "react-router-dom"
import { Navbar } from "../components/Navbar"
import { Footer } from "../components/Footer"
import { Toaster } from "../ui/Toaster"
import { KeyboardShortcuts } from "../components/KeyboardShortcuts"

// Estructura común de todas las páginas: barra superior, la página y el pie.
//
// ScrollRestoration (de React Router) hace con el scroll lo que haría el
// navegador en una web clásica:
// - al ir a una página nueva, empieza arriba;
// - al volver atrás, te devuelve a la posición donde estabas.
// Sustituye al antiguo ScrollToTop, que nunca recibía la ubicación y por eso
// no llegaba a hacer nada. Guarda las posiciones en sessionStorage.
export const Layout = () => {
    return (
        <>
            <ScrollRestoration />
            <Navbar />
            <Outlet />
            <Footer />
            <Toaster />
            <KeyboardShortcuts />
        </>
    )
}
