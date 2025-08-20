import React, { useState, useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, SafeAreaView, Alert, TextInput, KeyboardAvoidingView, Platform, Animated } from 'react-native';
import { supabase } from './supabaseClient';

export default function App() {
  const [selectedTab, setSelectedTab] = useState('home');
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [currentScreen, setCurrentScreen] = useState('landing');
  const [isFirstTimeUser, setIsFirstTimeUser] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState(0);
  const [needsDisclaimerAcceptance, setNeedsDisclaimerAcceptance] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    name: '',
    verificationCode: ''
  });
  const [welcomeAnimation] = useState(new Animated.Value(0));
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkUser();
  }, []);

  const checkUser = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setIsSignedIn(true);
        setCurrentScreen('home');
        
        const { data: preferences, error: prefsError } = await supabase
          .from('user_preferences')
          .select('disclaimer_accepted')
          .eq('user_id', session.user.id)
          .single();
        
        console.log('User preferences:', preferences);
        console.log('Preferences error:', prefsError);
        
        // If no record exists, they haven't accepted
        const hasAcceptedDisclaimer = preferences?.disclaimer_accepted === true;
        const isNewUser = session.user.user_metadata?.first_login !== false;
        
        console.log('Has accepted disclaimer:', hasAcceptedDisclaimer);
        console.log('Is new user:', isNewUser);
        console.log('Setting needsDisclaimerAcceptance to:', !hasAcceptedDisclaimer);
        
        setNeedsDisclaimerAcceptance(!hasAcceptedDisclaimer);
        setIsFirstTimeUser(isNewUser);
      }
    } catch (error) {
      console.error('Session check error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    console.log('useEffect triggered - isSignedIn:', isSignedIn, 'needsDisclaimerAcceptance:', needsDisclaimerAcceptance);
    if (isSignedIn && needsDisclaimerAcceptance) {
      console.log('Setting showOnboarding to true');
      setShowOnboarding(true);
      setOnboardingStep(0);
    }
  }, [isSignedIn, needsDisclaimerAcceptance]);

  const handleOnboardingNext = () => {
    if (onboardingStep < 0) {
      setOnboardingStep(onboardingStep + 1);
    } else {
      setShowOnboarding(false);
      runWelcomeAnimation();
    }
  };

  const handleDisclaimerAccept = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      console.log('handleDisclaimerAccept - User:', user?.id);
      
      if (user) {
        console.log('Attempting to update disclaimer_accepted to true for user:', user.id);
        
        const { data, error } = await supabase
          .from('user_preferences')
          .update({
            disclaimer_accepted: true
          })
          .eq('user_id', user.id);
        
        console.log('Upsert result - data:', data);
        console.log('Upsert result - error:', error);
        
        if (error) {
          console.error('Database update error:', error);
        } else {
          console.log('Successfully updated disclaimer_accepted to true');
        }
      }
      setNeedsDisclaimerAcceptance(false);
      setShowOnboarding(false);
      
      if (isFirstTimeUser) {
        runWelcomeAnimation();
      }
    } catch (error) {
      console.error('Error saving disclaimer acceptance:', error);
      setNeedsDisclaimerAcceptance(false);
      setShowOnboarding(false);
      
      if (isFirstTimeUser) {
        runWelcomeAnimation();
      }
    }
  };

  const runWelcomeAnimation = () => {
    Animated.sequence([
      Animated.timing(welcomeAnimation, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.delay(2000),
      Animated.timing(welcomeAnimation, {
        toValue: 2,
        duration: 500,
        useNativeDriver: true,
      })
    ]).start(() => {
      setIsFirstTimeUser(false);
    });
  };

  const handleSignOut = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Sign Out', 
          onPress: async () => {
            try {
              await supabase.auth.signOut();
              setIsSignedIn(false);
              setCurrentScreen('landing');
              setFormData({
                email: '',
                password: '',
                confirmPassword: '',
                name: '',
                verificationCode: ''
              });
            } catch (error) {
              console.error('Sign out error:', error);
            }
          },
          style: 'destructive'
        }
      ]
    );
  };

  const handleSignUp = async () => {
    if (!formData.name || !formData.email || !formData.password || !formData.confirmPassword) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }
    if (formData.password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: {
            name: formData.name,
          },
          emailRedirectTo: undefined,
        }
      });

      if (error) {
        Alert.alert('Sign Up Error', error.message);
        return;
      }

      if (data.user && data.user.identities && data.user.identities.length === 0) {
        Alert.alert('Error', 'This email is already registered. Please sign in.');
        setCurrentScreen('signin');
        return;
      }

      Alert.alert(
        'Verification Email Sent',
        `Please check ${formData.email} for a verification link to complete your registration.`,
        [{ text: 'OK', onPress: () => setCurrentScreen('signin') }]
      );
    } catch (error) {
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
      console.error('Sign up error:', error);
    }
  };

  const handleVerification = async () => {
    if (formData.verificationCode.length !== 6) {
      Alert.alert('Error', 'Please enter a valid 6-digit code');
      return;
    }
    
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: formData.email,
        token: formData.verificationCode,
        type: 'signup'
      });

      if (error) {
        Alert.alert('Verification Error', error.message);
        return;
      }

      if (data.user) {
        setIsSignedIn(true);
        setIsFirstTimeUser(true);
        setCurrentScreen('home');
      }
    } catch (error) {
      Alert.alert('Error', 'Verification failed. Please try again.');
      console.error('Verification error:', error);
    }
  };

  const handleSignIn = async () => {
    if (!formData.email || !formData.password) {
      Alert.alert('Error', 'Please enter email and password');
      return;
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password,
      });

      if (error) {
        Alert.alert('Sign In Error', error.message);
        return;
      }

      if (data.user) {
        setIsSignedIn(true);
        
        const { data: preferences, error: prefsError } = await supabase
          .from('user_preferences')
          .select('disclaimer_accepted')
          .eq('user_id', data.user.id)
          .single();
        
        console.log('Sign-in - User preferences:', preferences);
        console.log('Sign-in - Preferences error:', prefsError);
        
        // If no record exists, they haven't accepted
        const hasAcceptedDisclaimer = preferences?.disclaimer_accepted === true;
        const isNewUser = data.user.user_metadata?.first_login !== false;
        
        console.log('Sign-in - Has accepted disclaimer:', hasAcceptedDisclaimer);
        console.log('Sign-in - Is new user:', isNewUser);
        console.log('Sign-in - Setting needsDisclaimerAcceptance to:', !hasAcceptedDisclaimer);
        
        setNeedsDisclaimerAcceptance(!hasAcceptedDisclaimer);
        setIsFirstTimeUser(isNewUser);
        
        if (!isNewUser) {
          await supabase.auth.updateUser({
            data: { first_login: false }
          });
        }
        
        setCurrentScreen('home');
      }
    } catch (error) {
      Alert.alert('Error', 'Sign in failed. Please try again.');
      console.error('Sign in error:', error);
    }
  };

  const renderHome = () => (
    <ScrollView style={styles.container}>
      <View style={styles.headerContainer}>
        <TouchableOpacity style={styles.profileButton} onPress={handleSignOut}>
          <Text style={styles.profileIcon}>👤</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.header}>
        <Text style={styles.title}>Mono</Text>
        <Text style={styles.subtitle}>Your Menopause Companion</Text>
      </View>
      
      <View style={styles.statsContainer}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>7</Text>
          <Text style={styles.statLabel}>Days Tracked</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>3</Text>
          <Text style={styles.statLabel}>Symptoms Today</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionGrid}>
          <TouchableOpacity style={styles.actionCard} onPress={() => setSelectedTab('symptoms')}>
            <Text style={styles.actionTitle}>Track Symptoms</Text>
            <Text style={styles.actionSubtitle}>Log how you're feeling</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.actionCard} onPress={() => setSelectedTab('cycle')}>
            <Text style={styles.actionTitle}>Cycle Tracker</Text>
            <Text style={styles.actionSubtitle}>Monitor your cycle</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.actionCard} onPress={() => setSelectedTab('nutrition')}>
            <Text style={styles.actionTitle}>Nutrition</Text>
            <Text style={styles.actionSubtitle}>Track food groups</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.actionCard} onPress={() => setSelectedTab('exercise')}>
            <Text style={styles.actionTitle}>Exercise</Text>
            <Text style={styles.actionSubtitle}>Log your activity</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.actionCard} onPress={() => setSelectedTab('supplements')}>
            <Text style={styles.actionTitle}>Supplements</Text>
            <Text style={styles.actionSubtitle}>Track your vitamins</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.actionCard} onPress={() => setSelectedTab('insights')}>
            <Text style={styles.actionTitle}>Insights</Text>
            <Text style={styles.actionSubtitle}>View patterns</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );

  const renderSymptoms = () => (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <TouchableOpacity style={styles.profileButton} onPress={handleSignOut}>
          <Text style={styles.profileIcon}>👤</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.title}>Track Symptoms</Text>
      <Text style={styles.subtitle}>How are you feeling today?</Text>
      {/* Symptom tracking interface will go here */}
    </View>
  );

  const renderCycle = () => (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <TouchableOpacity style={styles.profileButton} onPress={handleSignOut}>
          <Text style={styles.profileIcon}>👤</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.title}>Cycle Tracker</Text>
      <Text style={styles.subtitle}>Monitor your menstrual cycle</Text>
      {/* Cycle tracking interface will go here */}
    </View>
  );

  const renderNutrition = () => (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <TouchableOpacity style={styles.profileButton} onPress={handleSignOut}>
          <Text style={styles.profileIcon}>👤</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.title}>Nutrition Tracker</Text>
      <Text style={styles.subtitle}>Track your food group consumption</Text>
      {/* Nutrition tracking interface will go here */}
    </View>
  );

  const renderExercise = () => (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <TouchableOpacity style={styles.profileButton} onPress={handleSignOut}>
          <Text style={styles.profileIcon}>👤</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.title}>Exercise Tracker</Text>
      <Text style={styles.subtitle}>Log your physical activity</Text>
      {/* Exercise tracking interface will go here */}
    </View>
  );

  const renderSupplements = () => (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <TouchableOpacity style={styles.profileButton} onPress={handleSignOut}>
          <Text style={styles.profileIcon}>👤</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.title}>Supplement Tracker</Text>
      <Text style={styles.subtitle}>Track your vitamins and supplements</Text>
      {/* Supplement tracking interface will go here */}
    </View>
  );

  const renderInsights = () => (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <TouchableOpacity style={styles.profileButton} onPress={handleSignOut}>
          <Text style={styles.profileIcon}>👤</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.title}>Insights</Text>
      <Text style={styles.subtitle}>View your patterns and trends</Text>
      {/* Insights and analytics will go here */}
    </View>
  );

  const renderLog = () => (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <TouchableOpacity style={styles.profileButton} onPress={handleSignOut}>
          <Text style={styles.profileIcon}>👤</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.title}>Daily Log</Text>
      <Text style={styles.subtitle}>Track your daily activities</Text>
      {/* Daily logging interface will go here */}
    </View>
  );

  const renderGoals = () => (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <TouchableOpacity style={styles.profileButton} onPress={handleSignOut}>
          <Text style={styles.profileIcon}>👤</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.title}>Goals</Text>
      <Text style={styles.subtitle}>Set and track your health goals</Text>
      {/* Goals interface will go here */}
    </View>
  );

  const renderLearn = () => (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <TouchableOpacity style={styles.profileButton} onPress={handleSignOut}>
          <Text style={styles.profileIcon}>👤</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.title}>Learn</Text>
      <Text style={styles.subtitle}>Educational resources about menopause</Text>
      {/* Educational content will go here */}
    </View>
  );

  const renderShop = () => (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <TouchableOpacity style={styles.profileButton} onPress={handleSignOut}>
          <Text style={styles.profileIcon}>👤</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.title}>Shop</Text>
      <Text style={styles.subtitle}>Recommended products and supplements</Text>
      {/* Shop interface will go here */}
    </View>
  );

  const renderLanding = () => (
    <View style={styles.authContainer}>
      <View style={styles.landingContent}>
        <Text style={styles.landingTitle}>Mono</Text>
        <Text style={styles.landingSubtitle}>Your Menopause Companion</Text>
        <Text style={styles.landingDescription}>
          Track symptoms, monitor your health, and get personalized insights for your menopause journey.
        </Text>
        <TouchableOpacity 
          style={styles.getStartedButton}
          onPress={() => setCurrentScreen('signup')}
        >
          <Text style={styles.getStartedText}>Get Started</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          onPress={() => setCurrentScreen('signin')}
        >
          <Text style={styles.signInLink}>Already have an account? Sign In</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderSignUp = () => (
    <KeyboardAvoidingView 
      style={styles.authContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.authScrollContent}>
        <Text style={styles.authTitle}>Create Account</Text>
        <Text style={styles.authSubtitle}>Join Mono to start your wellness journey</Text>
        
        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Full Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your name"
            placeholderTextColor="#999"
            value={formData.name}
            onChangeText={(text) => setFormData({...formData, name: text})}
          />
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Email</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your email"
            placeholderTextColor="#999"
            keyboardType="email-address"
            autoCapitalize="none"
            value={formData.email}
            onChangeText={(text) => setFormData({...formData, email: text})}
          />
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Password</Text>
          <TextInput
            style={styles.input}
            placeholder="Create a password"
            placeholderTextColor="#999"
            secureTextEntry
            value={formData.password}
            onChangeText={(text) => setFormData({...formData, password: text})}
            textContentType="newPassword"
            autoComplete="password-new"
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="next"
            blurOnSubmit={false}
          />
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Confirm Password</Text>
          <TextInput
            style={styles.input}
            placeholder="Confirm your password"
            placeholderTextColor="#999"
            secureTextEntry
            value={formData.confirmPassword}
            onChangeText={(text) => setFormData({...formData, confirmPassword: text})}
            textContentType="newPassword"
            autoComplete="password-new"
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="done"
          />
        </View>

        <TouchableOpacity 
          style={styles.primaryButton}
          onPress={handleSignUp}
        >
          <Text style={styles.primaryButtonText}>Sign Up</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          onPress={() => setCurrentScreen('signin')}
        >
          <Text style={styles.linkText}>Already have an account? Sign In</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );

  const renderVerification = () => (
    <View style={styles.authContainer}>
      <View style={styles.authContent}>
        <Text style={styles.authTitle}>Verify Your Email</Text>
        <Text style={styles.authSubtitle}>We've sent a verification code to {formData.email}</Text>
        
        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Verification Code</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter 6-digit code"
            placeholderTextColor="#999"
            keyboardType="number-pad"
            maxLength={6}
            value={formData.verificationCode}
            onChangeText={(text) => setFormData({...formData, verificationCode: text})}
          />
        </View>

        <TouchableOpacity 
          style={styles.primaryButton}
          onPress={handleVerification}
        >
          <Text style={styles.primaryButtonText}>Verify Email</Text>
        </TouchableOpacity>

        <TouchableOpacity>
          <Text style={styles.linkText}>Resend Code</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderSignIn = () => (
    <KeyboardAvoidingView 
      style={styles.authContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.authContent}>
        <Text style={styles.authTitle}>Welcome Back</Text>
        <Text style={styles.authSubtitle}>Sign in to continue</Text>
        
        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Email</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your email"
            placeholderTextColor="#999"
            keyboardType="email-address"
            autoCapitalize="none"
            value={formData.email}
            onChangeText={(text) => setFormData({...formData, email: text})}
          />
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Password</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your password"
            placeholderTextColor="#999"
            secureTextEntry
            value={formData.password}
            onChangeText={(text) => setFormData({...formData, password: text})}
            textContentType="password"
            autoComplete="password"
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="done"
          />
        </View>

        <TouchableOpacity 
          style={styles.primaryButton}
          onPress={handleSignIn}
        >
          <Text style={styles.primaryButtonText}>Sign In</Text>
        </TouchableOpacity>

        <TouchableOpacity>
          <Text style={styles.linkText}>Forgot Password?</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          onPress={() => setCurrentScreen('signup')}
        >
          <Text style={styles.linkText}>Don't have an account? Sign Up</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );

  const renderOnboarding = () => {
    console.log('renderOnboarding called');
    return (
      <View style={styles.onboardingOverlay}>
        <View style={styles.onboardingModal}>
          <View style={styles.onboardingContent}>
            <Text style={styles.onboardingTitle}>Disclaimer</Text>
            <Text style={styles.onboardingSubtitle}>Please read, it's important!</Text>
            
            <ScrollView style={styles.disclaimerContainer} showsVerticalScrollIndicator={true}>
              <Text style={styles.disclaimerText}>
                The services provided in our app including the wellbeing tracker and access to expert advice, articles, and resources, are not intended as a substitute for the advice provided by your own general practitioner, physicians or other health care providers.
                {'\n\n'}
                Information provided on our website is not intended to be a substitute for professional medical advice.
                {'\n\n'}
                You should not take, or refrain from taking any action based on the content of this app, without first seeking medical advice. In the event of any illness you are required to contact your general practitioner, physician or your nearest hospital, or contact the emergency services, as soon as possible.
              </Text>
            </ScrollView>
            
            <TouchableOpacity 
              style={styles.acceptButton}
              onPress={handleDisclaimerAccept}
            >
              <Text style={styles.acceptButtonText}>I Understand & Accept</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  const renderWelcomeAnimation = () => {
    const opacity = welcomeAnimation.interpolate({
      inputRange: [0, 1, 2],
      outputRange: [0, 1, 0]
    });

    const scale = welcomeAnimation.interpolate({
      inputRange: [0, 1, 2],
      outputRange: [0.5, 1, 1]
    });

    return (
      <Animated.View style={[styles.welcomeOverlay, { opacity }]}>
        <Animated.View style={[styles.welcomeContent, { transform: [{ scale }] }]}>
          <Text style={styles.welcomeEmoji}>🎉</Text>
          <Text style={styles.welcomeTitle}>Welcome to Mono!</Text>
          <Text style={styles.welcomeSubtitle}>Your personalized menopause companion</Text>
        </Animated.View>
      </Animated.View>
    );
  };

  const renderContent = () => {
    switch (selectedTab) {
      case 'home':
        return renderHome();
      case 'insights':
        return renderInsights();
      case 'log':
        return renderLog();
      case 'goals':
        return renderGoals();
      case 'learn':
        return renderLearn();
      case 'shop':
        return renderShop();
      case 'symptoms':
        return renderSymptoms();
      case 'cycle':
        return renderCycle();
      case 'nutrition':
        return renderNutrition();
      case 'exercise':
        return renderExercise();
      case 'supplements':
        return renderSupplements();
      default:
        return renderHome();
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  if (!isSignedIn) {
    switch (currentScreen) {
      case 'landing':
        return renderLanding();
      case 'signup':
        return renderSignUp();
      case 'verify':
        return renderVerification();
      case 'signin':
        return renderSignIn();
      default:
        return renderLanding();
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      {renderContent()}
      {showOnboarding && renderOnboarding()}
      {isFirstTimeUser && !showOnboarding && renderWelcomeAnimation()}
      <View style={styles.bottomNav}>
        <TouchableOpacity 
          style={[styles.navItem, selectedTab === 'home' && styles.navItemActive]} 
          onPress={() => setSelectedTab('home')}
        >
          <View style={styles.navIconContainer}>
            <View style={[styles.navIcon, selectedTab === 'home' && styles.navIconActive]}>
              <Text style={[styles.navIconText, selectedTab === 'home' && styles.navIconTextActive]}>🏠</Text>
            </View>
            <Text style={[styles.navText, selectedTab === 'home' && styles.navTextActive]}>Home</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.navItem, selectedTab === 'insights' && styles.navItemActive]} 
          onPress={() => setSelectedTab('insights')}
        >
          <View style={styles.navIconContainer}>
            <View style={[styles.navIcon, selectedTab === 'insights' && styles.navIconActive]}>
              <Text style={[styles.navIconText, selectedTab === 'insights' && styles.navIconTextActive]}>📊</Text>
            </View>
            <Text style={[styles.navText, selectedTab === 'insights' && styles.navTextActive]}>Insights</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.navItem, selectedTab === 'log' && styles.navItemActive]} 
          onPress={() => setSelectedTab('log')}
        >
          <View style={styles.navIconContainer}>
            <View style={[styles.navIcon, selectedTab === 'log' && styles.navIconActive]}>
              <Text style={[styles.navIconText, selectedTab === 'log' && styles.navIconTextActive]}>📝</Text>
            </View>
            <Text style={[styles.navText, selectedTab === 'log' && styles.navTextActive]}>Log</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.navItem, selectedTab === 'goals' && styles.navItemActive]} 
          onPress={() => setSelectedTab('goals')}
        >
          <View style={styles.navIconContainer}>
            <View style={[styles.navIcon, selectedTab === 'goals' && styles.navIconActive]}>
              <Text style={[styles.navIconText, selectedTab === 'goals' && styles.navIconTextActive]}>🎯</Text>
            </View>
            <Text style={[styles.navText, selectedTab === 'goals' && styles.navTextActive]}>Goals</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.navItem, selectedTab === 'learn' && styles.navItemActive]} 
          onPress={() => setSelectedTab('learn')}
        >
          <View style={styles.navIconContainer}>
            <View style={[styles.navIcon, selectedTab === 'learn' && styles.navIconActive]}>
              <Text style={[styles.navIconText, selectedTab === 'learn' && styles.navIconTextActive]}>📚</Text>
            </View>
            <Text style={[styles.navText, selectedTab === 'learn' && styles.navTextActive]}>Learn</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.navItem, selectedTab === 'shop' && styles.navItemActive]} 
          onPress={() => setSelectedTab('shop')}
        >
          <View style={styles.navIconContainer}>
            <View style={[styles.navIcon, selectedTab === 'shop' && styles.navIconActive]}>
              <Text style={[styles.navIconText, selectedTab === 'shop' && styles.navIconTextActive]}>🛒</Text>
            </View>
            <Text style={[styles.navText, selectedTab === 'shop' && styles.navTextActive]}>Shop</Text>
          </View>
        </TouchableOpacity>
      </View>
      <StatusBar style="auto" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#fff',
  },
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 30,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 16,
    color: '#000',
    textAlign: 'center',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 30,
  },
  statCard: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 12,
    flex: 1,
    marginHorizontal: 5,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#a64d79',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#a64d79',
  },
  statLabel: {
    fontSize: 12,
    color: '#000',
    marginTop: 5,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 15,
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  actionCard: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 12,
    width: '48%',
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#a64d79',
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    marginBottom: 5,
  },
  actionSubtitle: {
    fontSize: 12,
    color: '#000',
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    height: 80,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navItemActive: {
  },
  navIconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  navIcon: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  navIconActive: {
  },
  navIconText: {
    fontSize: 20,
  },
  navIconTextActive: {
  },
  navText: {
    fontSize: 11,
    color: '#000',
  },
  navTextActive: {
    color: '#a64d79',
    fontWeight: '600',
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingTop: 10,
    marginBottom: -10,
  },
  profileButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#a64d79',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  profileIcon: {
    fontSize: 20,
  },
  authContainer: {
    flex: 1,
    backgroundColor: '#fff',
    justifyContent: 'center',
    padding: 20,
  },
  authContent: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  authScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 40,
  },
  landingContent: {
    alignItems: 'center',
    padding: 20,
  },
  landingTitle: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#a64d79',
    marginBottom: 10,
  },
  landingSubtitle: {
    fontSize: 20,
    color: '#000',
    marginBottom: 30,
  },
  landingDescription: {
    fontSize: 16,
    color: '#000',
    textAlign: 'center',
    marginBottom: 40,
    paddingHorizontal: 20,
    lineHeight: 24,
  },
  getStartedButton: {
    backgroundColor: '#a64d79',
    paddingHorizontal: 40,
    paddingVertical: 15,
    borderRadius: 25,
    marginBottom: 20,
    width: '80%',
    alignItems: 'center',
  },
  getStartedText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  signInLink: {
    color: '#a64d79',
    fontSize: 14,
    marginTop: 10,
  },
  authTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 10,
    textAlign: 'center',
  },
  authSubtitle: {
    fontSize: 16,
    color: '#000',
    marginBottom: 30,
    textAlign: 'center',
  },
  inputContainer: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    color: '#000',
    marginBottom: 8,
    fontWeight: '500',
  },
  input: {
    borderWidth: 1,
    borderColor: '#a64d79',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#000',
    backgroundColor: '#fff',
    height: 48,
  },
  primaryButton: {
    backgroundColor: '#a64d79',
    paddingVertical: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 20,
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  linkText: {
    color: '#a64d79',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 10,
  },
  welcomeOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  welcomeContent: {
    alignItems: 'center',
    padding: 40,
  },
  welcomeEmoji: {
    fontSize: 80,
    marginBottom: 20,
  },
  welcomeTitle: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#a64d79',
    marginBottom: 10,
  },
  welcomeSubtitle: {
    fontSize: 18,
    color: '#000',
    textAlign: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  loadingText: {
    fontSize: 18,
    color: '#a64d79',
  },
  onboardingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2000,
  },
  onboardingModal: {
    backgroundColor: '#fff',
    margin: 20,
    borderRadius: 16,
    padding: 0,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    maxHeight: '80%',
    width: '90%',
  },
  onboardingContent: {
    padding: 24,
  },
  onboardingTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 8,
    textAlign: 'center',
  },
  onboardingSubtitle: {
    fontSize: 16,
    color: '#000',
    marginBottom: 20,
    textAlign: 'center',
    fontWeight: '500',
  },
  disclaimerContainer: {
    maxHeight: 300,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 16,
    backgroundColor: '#f9f9f9',
  },
  disclaimerText: {
    fontSize: 14,
    color: '#000',
    lineHeight: 22,
    textAlign: 'left',
  },
  acceptButton: {
    backgroundColor: '#28a745',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  acceptButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
