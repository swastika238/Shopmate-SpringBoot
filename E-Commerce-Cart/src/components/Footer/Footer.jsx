import React from 'react';
import { Link } from 'react-router-dom';
import { FaLock, FaMicrochip, FaRobot } from 'react-icons/fa';

const Footer = () => {
  return (
    <footer className="bg-slate-950 text-slate-300 mt-20 border-t border-slate-800">
      <div className="max-w-[1400px] mx-auto px-6 lg:px-10 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
        <div>
          <Link to="/" className="text-2xl font-extrabold text-white tracking-tight">
            SHOP<span className="text-indigo-400">Mate</span>
          </Link>
          <p className="text-sm text-slate-400 mt-3 leading-relaxed">
            AI-powered electronics storefront backed by Spring Boot microservices, PostgreSQL,
            FastAPI RAG support, and hybrid ML recommendations.
          </p>
          <div className="flex items-center gap-4 mt-4 text-xs text-cyan-400 font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <FaMicrochip /> Live Catalog
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FaLock /> JWT Secured
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FaRobot /> RAG + ML
            </span>
          </div>
        </div>

        <div>
          <h3 className="text-white font-bold text-sm uppercase tracking-wider mb-4">Categories</h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link to="/products?category=smartphones" className="hover:text-cyan-400 transition">
                Smartphones
              </Link>
            </li>
            <li>
              <Link to="/products?category=laptops" className="hover:text-cyan-400 transition">
                Laptops
              </Link>
            </li>
            <li>
              <Link to="/products?category=audio" className="hover:text-cyan-400 transition">
                Audio
              </Link>
            </li>
            <li>
              <Link to="/products?category=accessories" className="hover:text-cyan-400 transition">
                Accessories
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-white font-bold text-sm uppercase tracking-wider mb-4">Account</h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link to="/login" className="hover:text-cyan-400 transition">
                Sign In
              </Link>
            </li>
            <li>
              <Link to="/register" className="hover:text-cyan-400 transition">
                Create Account
              </Link>
            </li>
            <li>
              <Link to="/orders" className="hover:text-cyan-400 transition">
                Order Tracking
              </Link>
            </li>
            <li>
              <Link to="/notifications" className="hover:text-cyan-400 transition">
                Notifications
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-white font-bold text-sm uppercase tracking-wider mb-4">
            Supported Payments
          </h3>
          <div className="flex flex-wrap gap-2">
            {['CARD', 'KHALTI', 'ESEWA', 'BANK_TRANSFER'].map((method) => (
              <span
                key={method}
                className="px-3 py-1 rounded-lg bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-200"
              >
                {method}
              </span>
            ))}
          </div>
          <p className="text-xs text-slate-500 mt-4">
            Need help with products, orders, shipping, or payments? Open the AI Store Assistant in
            the bottom-right corner.
          </p>
        </div>
      </div>

      <div className="border-t border-slate-900 py-5 px-6 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} SHOPMate Electronics & AI Microservices Platform.
      </div>
    </footer>
  );
};

export default Footer;
