'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ConnectButton } from '@rainbow-me/rainbowkit';

export function Header() {
  const pathname = usePathname();

  const isActive = (path: string) => pathname === path;

  return (
    <header className="header">
      <div className="header-content">
        <div className="logo">
          <h1>PingPay</h1>
        </div>
        
        <nav className="navigation">
          <Link 
            href="/" 
            className={`nav-link ${isActive('/') ? 'active' : ''}`}
          >
            Marketplace
          </Link>
          <Link 
            href="/asset-listing" 
            className={`nav-link ${isActive('/asset-listing') ? 'active' : ''}`}
          >
            List Asset
          </Link>
          <Link 
            href="/profile" 
            className={`nav-link ${isActive('/profile') ? 'active' : ''}`}
          >
            Profile
          </Link>
        </nav>

        <div className="wallet-section">
          <ConnectButton />
        </div>
      </div>
    </header>
  );
} 