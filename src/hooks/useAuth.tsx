// Updated redirect URLs
const redirectUrl = 'https://usestudyshare.vercel.app';

const useAuth = () => {
    // Assume we have a function that handles authentication
    const authenticate = () => { 
        // On successful authentication, redirect to the URL
        window.location.href = redirectUrl;
    };

    return { authenticate };
};

export default useAuth;
