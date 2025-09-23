# Overview

This is a Hedera DApp (Decentralized Application) built with React and TypeScript that provides multi-wallet integration for the Hedera blockchain network. The application demonstrates HBAR transfer functionality with support for multiple wallet providers including WalletConnect (HashPack, Blade, Kabila) and MetaMask. It serves as a starter template for building Hedera blockchain applications with modern web technologies.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **React SPA**: Single-page application built with React 18 and TypeScript
- **UI Framework**: shadcn/ui components with Radix UI primitives and Tailwind CSS
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: React Context API for wallet state management
- **Query Management**: TanStack Query for server state management

## Backend Architecture
- **Express Server**: Node.js server with Express framework
- **Development Setup**: Vite for development server with hot module replacement
- **Static Serving**: Express serves built React application in production
- **API Structure**: RESTful API endpoints with `/api` prefix

## Data Storage
- **Database ORM**: Drizzle ORM with PostgreSQL support
- **Schema Definition**: Shared TypeScript schemas between client and server
- **Migrations**: Database migrations handled by Drizzle Kit
- **In-Memory Fallback**: MemStorage class for development/testing without database

## Authentication and Authorization
- **Wallet-Based Auth**: Authentication through blockchain wallet connections
- **Multi-Wallet Support**: Integrated support for HashPack, Blade, Kabila, and MetaMask wallets
- **Session Management**: Wallet connection state managed through React Context

## Design System
- **Component Library**: Custom UI components built on shadcn/ui foundation
- **Styling**: Tailwind CSS with custom design tokens and dark/light mode support
- **Typography**: Inter font family with consistent sizing and weights
- **Color System**: HSL-based color palette with CSS custom properties for theming

# External Dependencies

## Blockchain Integration
- **Hedera SDK**: `@hashgraph/sdk` for Hedera blockchain interactions
- **Hedera Wallet Connect**: `@hashgraph/hedera-wallet-connect` for wallet connectivity
- **WalletConnect Modal**: `@walletconnect/modal` for wallet selection interface

## Database and Storage
- **Neon Database**: `@neondatabase/serverless` for PostgreSQL database connectivity
- **Drizzle ORM**: Database queries and schema management
- **Connection Pooling**: Built-in connection pooling through Neon serverless driver

## UI and Styling
- **Radix UI**: Complete set of accessible UI primitives
- **Tailwind CSS**: Utility-first CSS framework
- **Lucide Icons**: Icon library for consistent iconography
- **Class Variance Authority**: Type-safe variant API for component styling

## Development Tools
- **Vite**: Fast development server and build tool
- **TypeScript**: Type safety and enhanced developer experience
- **ESBuild**: Fast JavaScript bundler for production builds
- **Replit Integration**: Custom plugins for Replit development environment

## Network Configuration
- **Hedera Testnet**: Default network configuration pointing to testnet
- **Mirror Node**: Hedera testnet mirror node for transaction history
- **JSON RPC**: HashIO API endpoint for blockchain interactions