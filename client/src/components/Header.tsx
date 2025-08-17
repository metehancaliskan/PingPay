'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useAccount } from 'wagmi';
import { createClient } from '@/utils/supabase/client';

export function Header() {
  const pathname = usePathname();
  const supabase = createClient();
  const { address, isConnected } = useAccount();

  const isActive = (path: string) => pathname === path;

  // Insert new address into users table when wallet connects
  useEffect(() => {
    const insertUser = async () => {
      if (!isConnected || !address) return;

      try {
        // Check if user already exists
        const { data: existingUser, error: selectError } = await supabase
          .from('users')
          .select('wallet_address')
          .eq('wallet_address', address)
          .single();

        if (selectError && selectError.code !== 'PGRST116') {
          // PGRST116 is "not found" error, which is expected for new users
          console.error('Error checking existing user:', selectError);
          return;
        }

        // If user doesn't exist, insert them
        if (!existingUser) {
          const { data, error } = await supabase
            .from('users')
            .insert([
              {
                wallet_address: address,
                created_at: new Date().toISOString(),
              }
            ])
            .select();

          if (error) {
            console.error('Error inserting user:', error);
          } else {
            console.log('✅ New user inserted:', data);
          }
        } else {
          console.log('✅ User already exists:', address);
        }
      } catch (error) {
        console.error('Error in insertUser:', error);
      }
    };

    insertUser();
  }, [address, isConnected, supabase]);

  return (
    <header className="header">
      <div className="header-content">
        <div className="logo">
          <img src="/pingpay-logo.png" alt="PingPay" />
        </div>
        
        <nav className="navigation">
          <Link 
            href="/" 
            className={`nav-link ${isActive('/') ? 'active' : ''}`}
          >
            Marketplace
          </Link>
          <Link 
            href="/product-listing" 
            className={`nav-link ${isActive('/product-listing') ? 'active' : ''}`}
          >
            List Product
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