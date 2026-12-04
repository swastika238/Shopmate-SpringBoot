import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { FaBell, FaBoxOpen, FaMicrochip, FaShieldAlt, FaSignOutAlt, FaUserCircle } from 'react-icons/fa';
import { IoSearch } from 'react-icons/io5';
import { RiShoppingBag4Fill } from 'react-icons/ri';
import { TbMenu2, TbX } from 'react-icons/tb';
import { useAuth, useCart } from '../../context/hooks';
import { shopmateApi } from '../../services/shopmateApi';

const Navbar = () => {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { totalItems, openDrawer } = useCart();
  const navigate = useNavigate();

  const [showMenu, setShowMenu] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [notificationCount, setNotificationCount] = useState(0);

  useEffect(() => {
    let active = true;
    if (!isAuthenticated) {
      return undefined;
    }
    shopmateApi
      .getMyNotifications()
      .then((list) => {
        if (active && Array.isArray(list)) setNotificationCount(list.length);
      })
      .catch(() => {
        if (active) setNotificationCount(0);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const displayedNotificationCount = isAuthenticated ? notificationCount : 0;

  const handleSearch = (e) => {
    e.preventDefault();
    const trimmed = searchTerm.trim();
    navigate(trimmed ? `/products?keyword=${encodeURIComponent(trimmed)}` : '/products');
    setShowMenu(false);
  };

  const navLinkClass = ({ isActive }) =>
    `font-semibold text-sm transition duration-200 ${
      isActive ? 'text-indigo-600' : 'text-slate-700 hover:text-indigo-600'
    }`;

  return (
    <header className="sticky top-0 left-0 w-full z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-sm">
      <nav className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10 h-20 flex items-center justify-between gap-4">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-cyan-500 text-white flex items-center justify-center shadow-sm">
            <FaMicrochip size={18} />
          </div>
          <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            SHOP<span className="text-indigo-600">Mate</span>
          </span>
          <span className="hidden sm:inline-block text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-full">
            Tech AI
          </span>
        </Link>

        {/* Desktop Nav */}
        <ul className="hidden md:flex items-center gap-7">
          <li>
            <NavLink to="/" className={navLinkClass}>
              Home
            </NavLink>
          </li>
          <li>
            <NavLink to="/products" className={navLinkClass}>
              Electronics
            </NavLink>
          </li>
          {isAuthenticated && (
            <>
              <li>
                <NavLink to="/orders" className={navLinkClass}>
                  My Orders
                </NavLink>
              </li>
              <li>
                <NavLink to="/profile" className={navLinkClass}>
                  Dashboard
                </NavLink>
              </li>
            </>
          )}
          {isAdmin && (
            <li>
              <NavLink to="/admin" className={navLinkClass}>
                Admin Catalog
              </NavLink>
            </li>
          )}
        </ul>

        {/* Search */}
        <form
          onSubmit={handleSearch}
          className="hidden lg:flex items-center flex-1 max-w-sm border border-slate-300 focus-within:border-indigo-500 rounded-full pl-4 pr-1.5 py-1 bg-slate-50"
        >
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search phones, laptops, audio..."
            className="bg-transparent focus:outline-none text-sm w-full text-slate-800 placeholder:text-slate-400"
          />
          <button
            type="submit"
            className="bg-indigo-600 hover:bg-indigo-700 text-white w-8 h-8 flex items-center justify-center rounded-full transition shrink-0"
            aria-label="Search products"
          >
            <IoSearch size={16} />
          </button>
        </form>

        {/* Right Actions */}
        <div className="flex items-center gap-3 sm:gap-4">
          {isAuthenticated && (
            <Link
              to="/notifications"
              className="relative p-2 text-slate-700 hover:text-indigo-600 transition"
              aria-label="Notifications"
              title="Notifications"
            >
              <FaBell size={20} />
              {displayedNotificationCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-cyan-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {displayedNotificationCount > 99 ? '99+' : displayedNotificationCount}
                </span>
              )}
            </Link>
          )}

          <button
            type="button"
            onClick={openDrawer}
            className="relative p-2 text-slate-700 hover:text-indigo-600 transition"
            aria-label="Open shopping cart"
          >
            <RiShoppingBag4Fill size={22} />
            {totalItems > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[19px] h-[19px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center">
                {totalItems}
              </span>
            )}
          </button>

          {isAuthenticated ? (
            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200">
              <Link
                to="/profile"
                className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-indigo-50 text-slate-800 text-sm font-semibold transition"
              >
                <FaUserCircle className="text-indigo-600 text-lg" />
                <span className="max-w-[110px] truncate">{user?.name || 'Account'}</span>
                {isAdmin && <FaShieldAlt className="text-cyan-600 text-xs" title="Admin" />}
              </Link>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/');
                }}
                className="p-2 text-slate-500 hover:text-red-600 transition"
                title="Logout"
                aria-label="Logout"
              >
                <FaSignOutAlt size={17} />
              </button>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Link
                to="/login"
                className="px-4 py-2 rounded-full text-sm font-semibold text-slate-700 hover:text-indigo-600 transition"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="px-4 py-2 rounded-full text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition"
              >
                Register
              </Link>
            </div>
          )}

          {/* Mobile Hamburger */}
          <button
            type="button"
            className="text-slate-800 text-2xl md:hidden p-1"
            onClick={() => setShowMenu((prev) => !prev)}
            aria-label="Toggle menu"
          >
            {showMenu ? <TbX /> : <TbMenu2 />}
          </button>
        </div>
      </nav>

      {/* Mobile Menu */}
      {showMenu && (
        <div className="md:hidden bg-white border-t border-slate-200 px-5 py-5 space-y-4 shadow-lg">
          <form
            onSubmit={handleSearch}
            className="flex items-center border border-slate-300 rounded-full pl-4 pr-1.5 py-1 bg-slate-50"
          >
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search electronics..."
              className="bg-transparent focus:outline-none text-sm w-full"
            />
            <button
              type="submit"
              className="bg-indigo-600 text-white w-8 h-8 flex items-center justify-center rounded-full"
            >
              <IoSearch size={16} />
            </button>
          </form>

          <div className="flex flex-col gap-3 text-sm font-semibold">
            <Link to="/" onClick={() => setShowMenu(false)} className="text-slate-800 hover:text-indigo-600">
              Home
            </Link>
            <Link to="/products" onClick={() => setShowMenu(false)} className="text-slate-800 hover:text-indigo-600">
              Electronics Catalog
            </Link>
            <Link to="/cart" onClick={() => setShowMenu(false)} className="text-slate-800 hover:text-indigo-600">
              Shopping Cart ({totalItems})
            </Link>
            {isAuthenticated ? (
              <>
                <Link to="/orders" onClick={() => setShowMenu(false)} className="text-slate-800 hover:text-indigo-600 flex items-center gap-2">
                  <FaBoxOpen /> My Orders
                </Link>
                <Link to="/notifications" onClick={() => setShowMenu(false)} className="text-slate-800 hover:text-indigo-600">
                  Notifications ({displayedNotificationCount})
                </Link>
                <Link to="/profile" onClick={() => setShowMenu(false)} className="text-slate-800 hover:text-indigo-600">
                  Profile & Dashboard
                </Link>
                {isAdmin && (
                  <Link to="/admin" onClick={() => setShowMenu(false)} className="text-indigo-700 hover:text-indigo-800">
                    Admin Catalog
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setShowMenu(false);
                    navigate('/');
                  }}
                  className="text-left text-red-600 pt-2 border-t border-slate-100"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <div className="flex gap-3 pt-2 border-t border-slate-100">
                <Link
                  to="/login"
                  onClick={() => setShowMenu(false)}
                  className="flex-1 text-center py-2 rounded-xl border border-slate-300 text-slate-800"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setShowMenu(false)}
                  className="flex-1 text-center py-2 rounded-xl bg-indigo-600 text-white"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
