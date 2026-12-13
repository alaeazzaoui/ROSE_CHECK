import { Routes, Route, Outlet } from "react-router-dom";
import ScrollToTop from "./components/ScrollToTop";
import RequireAuth from "./components/RequireAuth";
import PublicLayout from "./components/PublicLayout";

import Welcome from "@/pages/Welcome";
import Auth from "@/pages/Auth";
import Login from "@/pages/Login";
import ResetPassword from "@/pages/ResetPassword";
import Home from "@/pages/Home";
import Exam from "@/pages/Exam";
import Centres from "@/pages/Centres";
import Profile from "@/pages/Profile";
import Chat from "@/pages/Chat";
import Reminders from "@/pages/Reminders";
import Journal from "@/pages/Journal";
import Report from "@/pages/Report";

const AppLayout = () => (
  <div className="min-h-screen lg:ps-60">
    <div className="mx-auto max-w-md lg:max-w-4xl lg:py-4">
      <Outlet />
    </div>
  </div>
);

export default function App() {
  return (
    <>
      <ScrollToTop />

      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Welcome />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/login" element={<Login />} />
          <Route path="/mot-de-passe-oublie" element={<ResetPassword />} />
        </Route>

        <Route element={<AppLayout />}>
          {/* Ouvertes aux visiteuses */}
          <Route path="/depistage" element={<Exam />} />
          <Route path="/centres" element={<Centres />} />
          {/* Ouverte sans compte : on peut signaler un problème de connexion. */}
          <Route path="/signaler" element={<Report />} />

          {/* Réservées aux comptes */}
          <Route element={<RequireAuth />}>
            <Route path="/tableau-de-bord" element={<Home />} />
            <Route path="/journal" element={<Journal />} />
            <Route path="/rappels" element={<Reminders />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/profil" element={<Profile />} />
          </Route>
        </Route>
      </Routes>
    </>
  );
}