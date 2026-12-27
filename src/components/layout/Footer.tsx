import { Link } from 'react-router-dom';
import { MarufLogoMark } from '../brand/MarufLogoMark';
import { BRAND } from '../../config/brand';
import { useAuth } from '../../contexts/AuthContext';

export function Footer() {
  const { user } = useAuth();
  return (
    <footer className="mt-12 sm:mt-20 border-t border-white/[0.08] bg-[#040406] pb-20 md:pb-10">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="flex flex-col md:flex-row justify-between gap-7 sm:gap-10">
          <div className="max-w-md space-y-3">
            <div className="flex items-center gap-2.5">
              <MarufLogoMark size={30} />
              <div className="flex flex-col leading-none">
                <span className="font-display text-sm font-bold tracking-[0.06em] text-[#F7F7FA]">
                  MARUF
                </span>
                <span className="font-display text-[9px] font-semibold tracking-[0.16em] text-[#F4CF6A] mt-0.5">
                  APP STORE
                </span>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-[#A8A8B3]">
              {BRAND.disclosure}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-8 text-xs">
            <div className="space-y-2.5">
              <h3 className="font-sans font-semibold text-[#F7F7FA]">Directory</h3>
              <ul className="space-y-2 text-[#A8A8B3]">
                <li>
                  <Link to="/" className="hover:text-[#F4CF6A] transition-colors">
                    Home
                  </Link>
                </li>
                <li>
                  <Link to="/explore" className="hover:text-[#F4CF6A] transition-colors">
                    Explore Categories
                  </Link>
                </li>
                <li>
                  <Link to="/search?sort=rating" className="hover:text-[#F4CF6A] transition-colors">
                    Top Rated
                  </Link>
                </li>
                <li>
                  <Link to="/assistant" className="hover:text-[#F4CF6A] transition-colors">
                    App Assistant
                  </Link>
                </li>
                <li>
                  <Link to="/compare" className="hover:text-[#F4CF6A] transition-colors">
                    Compare Apps
                  </Link>
                </li>
                <li>
                  <Link to="/collections" className="hover:text-[#F4CF6A] transition-colors">
                    Collections
                  </Link>
                </li>
                <li>
                  <Link to="/timeline" className="hover:text-[#F4CF6A] transition-colors">
                    Update Timeline
                  </Link>
                </li>
                <li>
                  <Link to="/requests" className="hover:text-[#F4CF6A] transition-colors">
                    Community Requests
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h3 className="font-sans font-semibold text-[#F7F7FA]">Platform</h3>
              <ul className="space-y-2 text-[#A8A8B3]">
                <li>
                  <Link to="/developer" className="hover:text-[#F4CF6A] transition-colors">
                    Developer Console
                  </Link>
                </li>
                {user?.role === 'admin' && (
                  <li>
                    <Link to="/admin" className="hover:text-[#F4CF6A] transition-colors">
                      Admin Console
                    </Link>
                  </li>
                )}
                <li>
                  <Link to="/profile" className="hover:text-[#F4CF6A] transition-colors">
                    Profile & Saved
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h3 className="font-sans font-semibold text-[#F7F7FA]">Policies</h3>
              <ul className="space-y-2 text-[#A8A8B3]">
                <li>
                  <Link to="/policy#about" className="hover:text-[#F4CF6A] transition-colors">
                    About App
                  </Link>
                </li>
                <li>
                  <Link to="/policy#privacy" className="hover:text-[#F4CF6A] transition-colors">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link to="/policy#terms" className="hover:text-[#F4CF6A] transition-colors">
                    Terms & Conditions
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="liquid-divider my-8" />

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#74747F]">
          <p>© {new Date().getFullYear()} {BRAND.name}. All rights reserved.</p>
          <p>Independent Android discovery platform.</p>
        </div>
      </div>
    </footer>
  );
}
