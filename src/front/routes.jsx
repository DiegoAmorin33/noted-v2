import {
  createBrowserRouter,
  createRoutesFromElements,
  Route,
} from "react-router-dom";
import { Layout } from "./pages/Layout";
import { Home } from "./pages/Home";
import NoteDetail from "./pages/NoteDetail";
import RegisterForm from "./pages/RegisterForm";
import LoginForm from "./pages/LoginForm";
import Profile from "./pages/Profile";
import PublicProfile from "./pages/PublicProfile";
import Favorites from "./pages/Favorites";
import Contact from "./components/Contact";
import AboutUs from "./components/AboutUs";
import NotFound from "./pages/NotFound";
export const router = createBrowserRouter(

    createRoutesFromElements(
    // CreateRoutesFromElements function allows you to build route elements declaratively.
    // Create your routes here, if you want to keep the Navbar and Footer in all views, add your new routes inside the containing Route.
    // Root, on the contrary, create a sister Route, if you have doubts, try it!
    // Note: keep in mind that errorElement will be the default page when you don't get a route, customize that page to make your project more attractive.
    // Note: The child paths of the Layout element replace the Outlet component with the elements contained in the "element" attribute of these child paths.

      // Root Route: All navigation will start from here.
      <Route path="/" element={<Layout />} errorElement={<NotFound />} >

        {/* Nested Routes: Defines sub-routes within the BaseHome component. */}
        <Route path="/" element={<Home />} />
        <Route path="/Profile" element={<Profile />} />
        <Route path="/u/:username" element={<PublicProfile />} />
        <Route path="/RegisterForm" element={<RegisterForm />} />
        <Route path="/login" element={<LoginForm />} />
        <Route path="/noteDetail/:id" element={<NoteDetail />} />
        <Route path="/favorites" element={<Favorites />}/>
        <Route path="/contact" element={<Contact />}/>
        <Route path="/about" element={<AboutUs />} />
        <Route path="*" element={<NotFound />} />
        </Route>
    )

); 