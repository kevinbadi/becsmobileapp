# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview
**Mono** - A React Native/Expo menopause companion app with Supabase backend for user authentication and data persistence.

## Development Commands

### Running the App
```bash
# Start Expo development server
npm start

# Run on iOS simulator
npm run ios

# Run on Android emulator  
npm run android

# Run in web browser
npm run web
```

### Installation
```bash
# Install dependencies
npm install

# If you encounter issues with iOS
cd ios && pod install
```

## Architecture Overview

### Tech Stack
- **Frontend**: React Native with Expo SDK 53
- **Backend**: Supabase (PostgreSQL database with authentication)
- **State Management**: React hooks (useState, useEffect)
- **Storage**: AsyncStorage for session persistence
- **Navigation**: Custom bottom tab navigation

### Project Structure
- `App.js` - Main application component with all screens and authentication logic
- `supabaseClient.js` - Supabase client configuration and initialization
- `index.js` - App entry point registering the root component
- `.env.example` - Template for environment variables (Supabase credentials)

### Key Application Flow
1. **Authentication Flow**:
   - Landing → Sign Up → Email Verification → Sign In
   - Session persistence via AsyncStorage
   - First-time users see disclaimer acceptance modal
   - Welcome animation for new users

2. **Main App Navigation**:
   - Bottom navigation with 6 tabs (Home, Insights, Log, Goals, Learn, Shop)
   - Additional screens accessible via quick action cards
   - Profile button in header for sign out

### Supabase Integration
- **Project ID**: `vnaozvndaenmxmbmjkvo`
- **Tables Used**: 
  - `user_preferences` - Stores disclaimer acceptance status
- **Authentication**: Email/password with automatic email verification
- **Session Management**: Handled through Supabase Auth with AsyncStorage

## Design System

### Color Palette
- **Primary Accent**: `#a64d79` (Light Pink) - Interactive elements, borders, active states
- **Text**: `#000` (Black) - All text elements
- **Background**: `#fff` (White) - Component and app backgrounds
- **Success**: `#28a745` (Green) - Accept/confirmation buttons

### UI Components Pattern
- Cards with light pink borders and subtle shadows
- Consistent padding and border radius (12px for cards, 8px for inputs)
- Bottom navigation with emoji icons and text labels
- Modal overlays for onboarding and disclaimers

## Important Implementation Details

### Authentication State Management
The app checks for existing sessions on load and manages three key states:
- `isSignedIn` - Whether user has valid session
- `needsDisclaimerAcceptance` - Whether user needs to accept disclaimer
- `isFirstTimeUser` - Whether to show welcome animation

### Database Schema Requirements
The app expects a `user_preferences` table with:
- `user_id` (UUID, foreign key to auth.users)
- `disclaimer_accepted` (boolean)

### Current Feature Status
Implemented:
- Complete authentication flow with email verification
- Dashboard with quick stats
- Bottom navigation structure
- Disclaimer acceptance modal
- Welcome animation for new users
- Sign out functionality

Placeholder screens ready for implementation:
- Symptom tracking
- Cycle tracker
- Nutrition monitoring
- Exercise logging
- Supplement tracking
- Insights and analytics
- Daily log
- Goals
- Learn (educational content)
- Shop (recommendations)