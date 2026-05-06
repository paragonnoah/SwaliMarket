# SwahiliConnect - Project TODO

## Phase 1: Database & API Architecture
- [x] Design and implement database schema (users, profiles, verification, sessions, payments)
- [x] Create tRPC procedures for auth and user management
- [x] Set up file storage for verification documents

## Phase 2: Backend API Routes
- [x] Implement tutor verification API (national ID, selfie, phone verification)
- [x] Implement learner verification API (email, government ID)
- [x] Create session management API (booking, status updates, cancellation)
- [x] Implement earnings tracker API for tutors
- [x] Set up admin approval/rejection endpoints

## Phase 3: Landing Page & Onboarding
- [x] Design and build elegant landing page with how-it-works section
- [x] Implement role selection flow (Tutor/Learner)
- [x] Create post-login role selection page
- [x] Build sign-up CTAs for both roles

## Phase 4: Verification Flows
- [ ] Build tutor verification form (national ID upload, selfie, phone number)
- [ ] Build learner verification form (email verification, government ID upload)
- [ ] Implement file upload functionality with secure storage
- [ ] Create verification status display and progress tracking

## Phase 5: Tutor Profile & Session Booking
- [ ] Build tutor profile page (bio, languages, experience, rate, badge)
- [ ] Implement availability calendar for tutors
- [ ] Create tutor browse/search interface for learners
- [ ] Build session booking form with time slot selection
- [ ] Implement booking confirmation flow

## Phase 6: Session Management Dashboards
- [ ] Build tutor dashboard (upcoming sessions, past sessions, session details)
- [ ] Build learner dashboard (upcoming sessions, past sessions, session details)
- [ ] Implement session status management (pending, confirmed, completed, cancelled)
- [ ] Create session cancellation functionality

## Phase 7: Admin Dashboard
- [ ] Build admin verification review interface (tutor submissions)
- [ ] Build admin verification review interface (learner submissions)
- [ ] Implement approval/rejection functionality with notes
- [ ] Create user management interface
- [ ] Build session management interface for admins

## Phase 8: Stripe Integration & Payments
- [ ] Set up Stripe account and API keys
- [ ] Implement payment processing at booking time ($20/hr)
- [ ] Create payout system for tutors (triggered after session completion)
- [ ] Build earnings tracker and payout history
- [ ] Implement payment status tracking

## Phase 9: Email Notifications
- [ ] Set up email service integration
- [ ] Implement booking confirmation emails
- [ ] Implement session reminder emails (24h before)
- [ ] Implement verification status emails (approved/rejected)
- [ ] Create in-app notification system

## Phase 10: Polish & Testing
- [ ] Refine UI/UX across all pages
- [ ] Test all verification flows
- [ ] Test booking and session management flows
- [ ] Test payment and payout flows
- [ ] Test admin approval workflows
- [ ] Performance optimization
- [ ] Cross-browser testing
- [ ] Final design polish and refinement
