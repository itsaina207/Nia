# Overview

This is a Hedera DApp (Decentralized Application) built with React and TypeScript that provides MGA stablecoin management capabilities on the Hedera testnet. The application features direct Hedera SDK integration for token creation, minting, and burning operations with real token IDs and supply control. It serves as a production-ready template for building Hedera blockchain applications with backend token management services.

# User Preferences

Preferred communication style: Simple, everyday language.

# Recent Changes (September 25, 2025)

## Implementation Status: COMPLETED
- ✅ Resolved MetaMask connection timeout issues with improved error handling
- ✅ Removed placeholder token data and implemented real token creation using Hedera SDK
- ✅ Created backend service using direct Hedera SDK with user's testnet credentials
- ✅ Developed API endpoints for token creation, minting, and burning operations
- ✅ Simplified frontend interface to use backend API calls instead of wallet connections
- ✅ Successfully deployed MGA stablecoin management DApp with real token operations
- ✅ **NEW**: Pivoted from scheduled transactions to direct association approach due to testnet limitations
- ✅ **NEW**: Implemented sponsored direct token associations where backend pays fees but user signs
- ✅ **NEW**: Created DirectAssociationDialog replacing ScheduledAssociationDialog for better UX

## Critical Discovery & Pivot (September 25, 2025)
- **Issue Discovered**: TokenAssociateTransaction is not whitelisted for scheduled transactions on Hedera testnet (SCHEDULED_TRANSACTION_NOT_IN_WHITELIST error)
- **Investigation**: Comprehensive error debugging revealed scheduled transactions cannot be used for token associations on testnet
- **Solution**: Implemented direct association approach where backend prepares and pays for transaction, user signs via wallet
- **Benefits**: Sponsored token associations (no gas fees for users), better wallet compatibility, immediate execution

## Architecture Migration
- **Previous**: Scheduled transactions for sponsored token associations (failed on testnet)
- **Current**: Direct wallet-signed associations with backend fee sponsorship
- **Benefits**: Works on testnet, better user experience, immediate execution, real fee sponsorship

# System Architecture

## Frontend Architecture
- **React SPA**: Single-page application built with React 18 and TypeScript
- **UI Framework**: shadcn/ui components with Radix UI primitives and Tailwind CSS
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: React Context API for wallet state management
- **Query Management**: TanStack Query for server state management

## Backend Architecture
- **Express Server**: Node.js server with Express framework
- **Hedera SDK Service**: Direct integration with Hedera SDK for token operations
- **Development Setup**: Vite for development server with hot module replacement
- **Static Serving**: Express serves built React application in production
- **API Structure**: RESTful API endpoints with `/api` prefix
- **Token Management**: Backend service handles token creation, minting, and burning operations

## Data Storage
- **Database ORM**: Drizzle ORM with PostgreSQL support
- **Schema Definition**: Shared TypeScript schemas between client and server
- **Migrations**: Database migrations handled by Drizzle Kit
- **In-Memory Fallback**: MemStorage class for development/testing without database

## Authentication and Authorization
- **SDK-Based Operations**: Direct backend operations using configured Hedera testnet credentials
- **Environment Secrets**: Secure handling of HEDERA_ACCOUNT_ID and HEDERA_PRIVATE_KEY
- **Session Management**: Simplified state management without wallet dependencies

## Design System
- **Component Library**: Custom UI components built on shadcn/ui foundation
- **Styling**: Tailwind CSS with custom design tokens and dark/light mode support
- **Typography**: Inter font family with consistent sizing and weights
- **Color System**: HSL-based color palette with CSS custom properties for theming

# External Dependencies

## Blockchain Integration
- **Hedera SDK**: `@hashgraph/sdk` for direct blockchain operations and token management
- **Token Operations**: Create, mint, and burn MGA stablecoin tokens on Hedera testnet
- **Real Token IDs**: Generates actual token IDs (format: 0.0.XXXXX) for production use
- **Supply Control**: Full control over token supply with mint and burn capabilities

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