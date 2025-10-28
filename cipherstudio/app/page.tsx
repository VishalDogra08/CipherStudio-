'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';

// --- Configuration ---
// Define the URL for the Node/Express backend server
const API_BASE_URL = 'http://localhost:8080/api';
const APP_ID = "cipherstudio-app"; // Fixed ID for this specific project space

// --- Types and Default Files ---
type FileContent = {
    code: string;
    hidden: boolean;
};

type ProjectFiles = Record<string, FileContent>;

interface UserData {
    userId: string;
    username: string;
}

const DEFAULT_FILES: ProjectFiles = {
    "/index.html": {
        code: `<!DOCTYPE html>
<html>
<head>
    <title>CipherStudio Preview</title>
    <style>
        body { font-family: sans-serif; margin: 0; padding: 20px; background-color: #f0f0f0; }
        .App { text-align: center; color: #282c34; padding: 20px; border-radius: 8px; background: white; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
        h1 { color: #3498db; }
        p { color: #2c3e50; }
    </style>
</head>
<body>
    <div class="App">
        <h1>Welcome to CipherStudio!</h1>
        <p>Your unique project is saved to MongoDB using your authenticated user ID.</p>
        <p>Edit this file and click save to persist your changes.</p>
    </div>
</body>
</html>`,
        hidden: false,
    },
};

const CORE_FILES = ['/index.html'];

// --- Type for the centralized file action dialog state ---
interface DialogState {
    action: 'none' | 'create' | 'rename' | 'delete';
    title: string;
    message: string;
    oldFilePath?: string;
    newFilePathInput?: string;
}

// --- Custom Components ---

// Simplified Button Component for repeated use
const Button: React.FC<{ onClick: () => void; className: string; children: React.ReactNode; disabled?: boolean }> = ({ onClick, className, children, disabled = false }) => (
    <button
        onClick={onClick}
        className={`px-4 py-2 text-sm font-medium rounded-md transition duration-150 ${className}`}
        disabled={disabled}
    >
        {children}
    </button>
);


// Renders the Auth Modal (Login/Register)
interface AuthModalProps {
    onAuthSuccess: (userData: UserData) => void;
}

const AuthModal: React.FC<AuthModalProps> = ({ onAuthSuccess }) => {
    const [isLogin, setIsLogin] = useState(true);
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(false);

    const handleAuth = async () => {
        if (!username || !password) {
            setMessage('Please enter both username and password.');
            return;
        }

        setLoading(true);
        setMessage('');

        const endpoint = isLogin ? 'login' : 'register';
        const url = `${API_BASE_URL}/auth/${endpoint}`;

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password }),
            });

            const data = await response.json();

            if (response.ok) {
                setMessage(data.message);
                // On success, pass the userId back to the main component
                onAuthSuccess({ userId: data.userId, username: data.username });

                // Store user ID in localStorage for persistence across refreshes
                localStorage.setItem('cipherstudio_user', JSON.stringify({ userId: data.userId, username: data.username }));
            } else {
                setMessage(`Error: ${data.message}`);
            }
        } catch (error) {
            console.error('Auth network error:', error);
            setMessage('A network error occurred. Could not connect to the server.');
        } finally {
            setLoading(false);
        }
    };

    const inputClasses = "w-full p-3 border border-gray-300 rounded-lg text-gray-900 focus:ring-blue-500 focus:border-blue-500";

    return (
        <div className="fixed inset-0 bg-gray-900/90 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-2xl p-8 w-full max-w-sm transform transition-all duration-300">
                <h2 className="text-3xl font-bold mb-6 text-gray-800 text-center">
                    {isLogin ? 'Sign In' : 'Register'}
                </h2>

                <div className="space-y-4">
                    <input
                        type="text"
                        placeholder="Username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className={inputClasses}
                        disabled={loading}
                    />
                    <input
                        type="password"
                        placeholder="Password (e.g., 123)"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className={inputClasses}
                        disabled={loading}
                    />
                </div>

                {message && <p className={`text-sm mt-4 text-center ${message.includes('Error') ? 'text-red-600' : 'text-green-600'}`}>{message}</p>}

                <Button
                    onClick={handleAuth}
                    className={`mt-6 w-full text-white ${loading ? 'bg-gray-400' : 'bg-blue-600 hover:bg-blue-700'}`}
                    disabled={loading}
                >
                    {loading ? 'Processing...' : isLogin ? 'Login and Load Project' : 'Register and Start Coding'}
                </Button>

                <p className="mt-6 text-center text-sm text-gray-600">
                    {isLogin ? "Don't have an account?" : 'Already have an account?'}
                    <button
                        onClick={() => setIsLogin(!isLogin)}
                        className="text-blue-600 font-semibold ml-1 hover:underline"
                        disabled={loading}
                    >
                        {isLogin ? 'Register' : 'Login'}
                    </button>
                </p>
            </div>
        </div>
    );
};

// --- IDE Components (Rendered after Auth) ---

const FileExplorer: React.FC<{ files: ProjectFiles, activeFile: string, setActiveFile: (path: string) => void, theme: 'dark' | 'light' }> = ({ files, activeFile, setActiveFile, theme }) => {
    const sortedFiles = useMemo(() => Object.keys(files).sort(), [files]);
    const isDark = theme === 'dark';

    const itemClass = (path: string) =>
        `px-4 py-2 text-sm cursor-pointer transition-all duration-150 ${
            activeFile === path
                ? isDark
                    ? 'bg-blue-600 text-white font-bold'
                    : 'bg-blue-100 text-blue-800 font-bold'
                : isDark
                    ? 'hover:bg-gray-700 text-gray-300'
                    : 'hover:bg-gray-200 text-gray-700'
        }`;

    return (
        <div className={isDark ? "bg-gray-800 h-full overflow-y-auto" : "bg-white h-full overflow-y-auto"}>
            <h3 className={`p-3 text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'} border-b ${isDark ? 'border-gray-700' : 'border-gray-300'}`}>
                Project Files
            </h3>
            {sortedFiles.filter(path => !files[path].hidden).map((path) => (
                <div
                    key={path}
                    className={itemClass(path)}
                    onClick={() => setActiveFile(path)}
                >
                    {path}
                </div>
            ))}
        </div>
    );
};

const CodeEditor: React.FC<{ activeFile: string, files: ProjectFiles, onCodeChange: (code: string) => void, theme: 'dark' | 'light' }> = ({ activeFile, files, onCodeChange, theme }) => {
    const isDark = theme === 'dark';
    const code = files[activeFile]?.code || '';

    const editorClasses = isDark
        ? "bg-gray-900 text-white"
        : "bg-white text-gray-900";

    const textareaRef = useRef<HTMLTextAreaElement>(null);

    // Dynamic height adjustment for editor
    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
        }
    }, [code]);

    return (
        <div className={`h-full overflow-y-auto p-4 ${editorClasses}`}>
            <h3 className="text-sm font-mono mb-2 opacity-60">Editing: {activeFile}</h3>
            <textarea
                ref={textareaRef}
                className={`w-full min-h-full p-2 font-mono text-sm resize-none outline-none ${editorClasses}`}
                style={{ height: 'calc(100% - 30px)' }}
                value={code}
                onChange={(e) => onCodeChange(e.target.value)}
                spellCheck="false"
            />
        </div>
    );
};

const LivePreview: React.FC<{ files: ProjectFiles }> = ({ files }) => {
    const htmlContent = files["/index.html"]?.code || '';
    const iframeRef = useRef<HTMLIFrameElement>(null);

    useEffect(() => {
        if (iframeRef.current && htmlContent) {
            const iframe = iframeRef.current;
            const doc = iframe.contentDocument;
            if (doc) {
                doc.open();
                doc.write(htmlContent);
                doc.close();
            }
        }
    }, [htmlContent]);

    return (
        <div className="h-full w-full p-2 bg-white flex flex-col">
            <h3 className="text-sm font-semibold mb-2 text-gray-800">Live Preview</h3>
            <iframe
                ref={iframeRef}
                title="Live Code Preview"
                className="w-full flex-grow border border-gray-300 rounded-lg shadow-inner bg-white"
                sandbox="allow-scripts allow-same-origin"
            />
        </div>
    );
};

interface IdeControlsProps {
    userData: UserData;
    isSaving: boolean;
    theme: 'dark' | 'light';
    setTheme: React.Dispatch<React.SetStateAction<'dark' | 'light'>>;
    setDialogState: React.Dispatch<React.SetStateAction<DialogState>>;
    handleManualSave: () => Promise<boolean>;
    handleLogout: () => void;
}

const IdeControls: React.FC<IdeControlsProps> = ({
                                                     userData,
                                                     isSaving,
                                                     theme,
                                                     setTheme,
                                                     setDialogState,
                                                     handleManualSave,
                                                     handleLogout,
                                                 }) => {
    const isDark = theme === 'dark';

    const handleCreateFile = () => setDialogState({ action: 'create', title: "Create New File", message: "Enter the new file path (e.g., /style.css):", newFilePathInput: '/' });
    const handleRenameFile = () => setDialogState({ action: 'rename', title: "Rename File", message: "Enter the current file path and its new path:", oldFilePath: '', newFilePathInput: '/' });
    const handleDeleteFile = () => setDialogState({ action: 'delete', title: "Delete File", message: "Enter the file path to delete. Core files cannot be deleted.", oldFilePath: '' });
    const handleToggleTheme = () => setTheme(prevTheme => (prevTheme === 'dark' ? 'light' : 'dark'));

    const saveButtonText = isSaving ? 'Saving...' : '💾 Save Project';
    const saveButtonClass = isSaving
        ? "px-4 py-1 text-sm bg-gray-500 text-white rounded shadow-md"
        : "px-4 py-1 text-sm bg-green-600 hover:bg-green-700 text-white rounded shadow-md transition duration-150";

    const themeButtonIcon = isDark ? '☀' : '🌙';

    return (
        <div className={`flex space-x-2 p-3 justify-between items-center shadow-lg ${isDark ? 'bg-gray-900' : 'bg-gray-100'}`}>
            <div className="flex items-center space-x-4">
                <span className={`text-sm italic ${isSaving ? (isDark ? 'text-yellow-400' : 'text-yellow-600') : (isDark ? 'text-gray-400' : 'text-gray-600')}`}>
                    {isSaving ? 'Autosaving...' : 'Persistence: MongoDB/Express (Auth Enabled)'}
                </span>
                <span className={`text-sm font-mono font-bold ${isDark ? 'text-blue-300' : 'text-blue-700'}`}>
                    User: {userData.username}
                </span>
            </div>

            <div className='flex space-x-2'>
                <Button onClick={handleManualSave} className={saveButtonClass} disabled={isSaving}>
                    {saveButtonText}
                </Button>
                <Button onClick={handleCreateFile} className="bg-blue-600 hover:bg-blue-700 text-white shadow-md">
                    + New File
                </Button>
                <Button onClick={handleRenameFile} className="bg-yellow-600 hover:bg-yellow-700 text-white shadow-md">
                    📝 Rename
                </Button>
                <Button onClick={handleDeleteFile} className="bg-red-600 hover:bg-red-700 text-white shadow-md">
                    🗑 Delete
                </Button>
                <Button onClick={handleToggleTheme} className="bg-gray-600 hover:bg-gray-700 text-white shadow-md">
                    {themeButtonIcon} Theme
                </Button>
                <Button onClick={handleLogout} className="bg-gray-500 hover:bg-gray-700 text-white shadow-md">
                    Logout
                </Button>
            </div>
        </div>
    );
};

// The File Action Dialog component for creating, renaming, and deleting files
interface FileActionDialogProps extends DialogState {
    theme: 'dark' | 'light';
    setDialogState: React.Dispatch<React.SetStateAction<DialogState>>;
    performAction: (action: DialogState['action'], oldPath?: string, newPath?: string) => void;
}

const FileActionDialog: React.FC<FileActionDialogProps> = ({
                                                               action,
                                                               title,
                                                               message,
                                                               oldFilePath,
                                                               newFilePathInput,
                                                               theme,
                                                               setDialogState,
                                                               performAction,
                                                           }) => {
    if (action === 'none') return null;

    const [currentOldPath, setCurrentOldPath] = useState(oldFilePath || '');
    const [currentNewPath, setCurrentNewPath] = useState(newFilePathInput || '');
    const [error, setError] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        setCurrentOldPath(oldFilePath || '');
        setCurrentNewPath(newFilePathInput || '');
        setError('');
        if (action !== 'none' && inputRef.current) {
            if (action === 'create' || action === 'rename') {
                inputRef.current.focus();
            }
        }
    }, [action, oldFilePath, newFilePathInput]);


    const handleConfirm = () => {
        setError('');

        let success = true;

        // Ensure paths start with /
        const oldP = currentOldPath.startsWith('/') ? currentOldPath : `/${currentOldPath}`;
        const newP = currentNewPath.startsWith('/') ? currentNewPath : `/${currentNewPath}`;

        // Validation Logic
        if (action === 'create' && (!newP || newP === '/')) {
            setError("New file path cannot be empty.");
            success = false;
        } else if (action === 'rename') {
            if (!oldP || !newP) {
                setError("Both old and new file paths are required.");
                success = false;
            } else if (oldP === newP) {
                setError("New path must be different from the old path.");
                success = false;
            } else if (CORE_FILES.includes(oldP)) {
                setError(`Cannot rename core file: ${oldP}`);
                success = false;
            }
        } else if (action === 'delete') {
            if (!oldP || CORE_FILES.includes(oldP)) {
                setError(`Cannot delete core file: ${oldP}`);
                success = false;
            }
        }

        if (success) {
            try {
                // Pass validated, normalized paths
                performAction(action, oldP, newP);
                setDialogState({ action: 'none', title: '', message: '' });
            } catch (e: any) {
                setError(e.message || "An unknown error occurred.");
            }
        }
    };

    const handleCancel = () => {
        setDialogState({ action: 'none', title: '', message: '' });
    };

    const themeClasses = theme === 'dark' ? "bg-gray-800 text-white shadow-xl" : "bg-white text-gray-900 shadow-2xl";
    const backdropClasses = theme === 'dark' ? "bg-black/60" : "bg-black/30";
    const inputClasses = theme === 'dark' ? "bg-gray-700 border-gray-600 text-white" : "bg-white border-gray-300 text-gray-900";

    return (
        <div className={`fixed inset-0 z-50 flex items-center justify-center ${backdropClasses}`} onClick={handleCancel}>
            <div className={`w-full max-w-lg p-6 rounded-lg ${themeClasses}`} onClick={e => e.stopPropagation()}>
                <h3 className="text-xl font-bold mb-4">{title}</h3>
                <p className="text-sm mb-4">{message}</p>

                {(action === 'rename' || action === 'delete') && (
                    <div className="mb-4">
                        <label className="block text-xs font-medium mb-1 opacity-75">File Path to Target (e.g., /random.js):</label>
                        <input
                            type="text"
                            className={`w-full p-2 border rounded-md ${inputClasses}`}
                            value={currentOldPath}
                            onChange={(e) => setCurrentOldPath(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleConfirm()}
                            placeholder="/index.html"
                            ref={action === 'rename' || action === 'delete' ? inputRef : undefined}
                            // Only allow editing for delete if it's not a core file
                            disabled={action === 'delete' && CORE_FILES.includes(currentOldPath.startsWith('/') ? currentOldPath : `/${currentOldPath}`)}
                        />
                    </div>
                )}

                {(action === 'create' || action === 'rename') && (
                    <div className="mb-4">
                        <label className="block text-xs font-medium mb-1 opacity-75">{action === 'create' ? 'New File Path:' : 'New Path (e.g., /newfile.js):'}</label>
                        <input
                            type="text"
                            className={`w-full p-2 border rounded-md ${inputClasses}`}
                            value={currentNewPath}
                            onChange={(e) => setCurrentNewPath(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleConfirm()}
                            placeholder="/components/new.js"
                            ref={action === 'create' ? inputRef : undefined}
                        />
                    </div>
                )}

                {error && <p className="text-red-500 text-sm mb-4">{error}</p>}

                <div className="flex justify-end space-x-3 mt-5">
                    <button
                        onClick={handleCancel}
                        className="px-4 py-2 text-sm font-medium rounded-md border transition duration-150 border-gray-500 bg-transparent hover:bg-gray-700 hover:text-white"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleConfirm}
                        className={`px-4 py-2 text-sm font-medium rounded-md text-white transition duration-150 
                            ${action === 'delete' ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`}
                        // Disabled check for core files
                        disabled={action === 'delete' && CORE_FILES.includes(currentOldPath.startsWith('/') ? currentOldPath : `/${currentOldPath}`)}
                    >
                        {action === 'delete' ? 'Delete' : 'Confirm'}
                    </button>
                </div>
            </div>
        </div>
    );
};


// --- Main IDE Component ---
export default function CipherStudio() {
    // 1. Core IDE State
    const [user, setUser] = useState<UserData | null>(null); // Holds authenticated user data
    const [projectFiles, setProjectFiles] = useState<ProjectFiles>(DEFAULT_FILES);
    const [activeFile, setActiveFile] = useState<string>("/index.html");

    // 2. Persistence State
    const [isSaving, setIsSaving] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const hasLoadedRef = useRef(false); // Track if we've successfully loaded at least once

    // 3. Theme State
    const [theme, setTheme] = useState<'dark' | 'light'>('dark');

    // 4. Custom Dialog State
    const [dialogState, setDialogState] = useState<DialogState>({ action: 'none', title: '', message: '' });


    // --- AUTHENTICATION HANDLERS ---

    const handleLogout = useCallback(() => {
        localStorage.removeItem('cipherstudio_user');
        setUser(null);
        setIsLoading(false);
        setProjectFiles(DEFAULT_FILES); // Clear files on logout
        setActiveFile("/index.html");
    }, []);

    // Initial check for a user saved in localStorage
    useEffect(() => {
        const storedUser = localStorage.getItem('cipherstudio_user');
        if (storedUser) {
            try {
                const parsedUser = JSON.parse(storedUser);
                if (parsedUser.userId && parsedUser.username) {
                    setUser(parsedUser);
                    // Do not set isLoading=false yet, because loadProject needs to run
                } else {
                    handleLogout(); // Clear invalid stored data
                }
            } catch (e) {
                handleLogout();
            }
        } else {
            setIsLoading(false); // Ready to show login if no stored user
        }
    }, [handleLogout]);


    // --- REAL API HANDLERS ---

    /**
     * @function saveProject
     * @description Makes a POST request to Express to save project files to MongoDB.
     */
    const saveProject = useCallback(async (filesToSave: ProjectFiles, showSaving = false): Promise<boolean> => {
        if (!user) {
            console.error("Cannot save: User not authenticated.");
            return false;
        }

        if (showSaving) setIsSaving(true);
        console.log(`Saving project for user ${user.username}...`);

        try {
            const response = await fetch(`${API_BASE_URL}/project`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    userId: user.userId, // DYNAMIC USER ID
                    appId: APP_ID,
                    files: JSON.stringify(filesToSave),
                }),
            });

            if (!response.ok) {
                const errorData = await response.json();
                console.error('Save API Error:', errorData);
                throw new Error(`Failed to save project: ${errorData.message || response.statusText}`);
            }

            console.log("Project saved successfully to MongoDB.");
            return true;
        } catch (e) {
            console.error("Network or Save Error:", e);
            return false;
        } finally {
            if (showSaving) {
                setTimeout(() => setIsSaving(false), 500);
            }
        }
    }, [user]);


    /**
     * @function loadProject
     * @description Makes a GET request to Express to load project files from MongoDB.
     */
    const loadProject = useCallback(async () => {
        if (!user) return; // Do not attempt to load without a user ID

        if (hasLoadedRef.current) return; // Prevent double loading

        setIsLoading(true);
        console.log(`Loading project for user ${user.username}...`);

        try {
            const response = await fetch(`${API_BASE_URL}/project/${user.userId}/${APP_ID}`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                },
            });

            if (response.status === 404) {
                console.log("No existing project found. Initializing with defaults.");
                await saveProject(DEFAULT_FILES, false); // Save the defaults immediately
                setProjectFiles(DEFAULT_FILES);
                setActiveFile("/index.html");
                hasLoadedRef.current = true;
                return;
            }

            if (!response.ok) {
                const errorData = await response.json();
                console.error('Load API Error:', errorData);
                throw new Error(`Failed to load project: ${errorData.message || response.statusText}`);
            }

            const data = await response.json();

            // The files field is a JSON string from the server, so we must parse it
            const loadedFiles = JSON.parse(data.files);

            if (Object.keys(loadedFiles).length > 0) {
                // Merge loaded files with defaults (ensures /index.html exists)
                const finalFiles = { ...DEFAULT_FILES, ...loadedFiles };
                setProjectFiles(finalFiles);
                const firstFile = Object.keys(finalFiles).find(key => !finalFiles[key].hidden) || "/index.html";
                setActiveFile(firstFile);
                console.log("Project loaded successfully from MongoDB.");
            } else {
                console.log("Loaded data was empty. Using default files.");
                setProjectFiles(DEFAULT_FILES);
            }
            hasLoadedRef.current = true;

        } catch (e) {
            console.error("Network or Load Error (using defaults):", e);
            setProjectFiles(DEFAULT_FILES);
            hasLoadedRef.current = true;
        } finally {
            setIsLoading(false);
        }
    }, [user, saveProject]);


    const handleManualSave = useCallback(() => saveProject(projectFiles, true), [projectFiles, saveProject]);


// --- Effects ---

// Load Project Effect (Runs when user state changes from null to a UserData object)
    useEffect(() => {
        if (user && !hasLoadedRef.current) {
            loadProject();
        }
    }, [user, loadProject]);

// Autosave Logic
    useEffect(() => {
        if (!user || isLoading) return; // Only autosave if logged in and done loading

        if (saveTimeoutRef.current) {
            clearTimeout(saveTimeoutRef.current);
        }

        if (Object.keys(projectFiles).length > 0) {
            saveTimeoutRef.current = setTimeout(() => {
                saveProject(projectFiles); // Autosave every 2 seconds after inactivity
            }, 2000);
        }

        return () => {
            if (saveTimeoutRef.current) {
                clearTimeout(saveTimeoutRef.current);
            }
        };
    }, [projectFiles, saveProject, isLoading, user]);


// --- File Action Logic ---

    const performFileAction = (action: DialogState['action'], oldPath?: string, newPath?: string) => {
        let updatedFiles: ProjectFiles = { ...projectFiles };
        const oldFile = oldPath?.startsWith('/') ? oldPath : `/${oldPath}`;
        const newFile = newPath?.startsWith('/') ? newPath : `/${newPath}`;


        if (action === 'create' && newFile) {
            if (updatedFiles[newFile]) throw new Error(`File ${newFile} already exists.`);

            // Use a sensible default based on extension
            const defaultCode = newFile.endsWith('.js')
                ? `console.log("File created: ${newFile}");`
                : (newFile.endsWith('.css')
                    ? `/* Styles for ${newFile} */`
                    : ``);

            updatedFiles[newFile] = { code: defaultCode, hidden: false };
            setActiveFile(newFile);

        } else if (action === 'rename' && oldFile && newFile) {
            if (!updatedFiles[oldFile]) throw new Error(`File ${oldFile} does not exist.`);
            if (CORE_FILES.includes(oldFile)) throw new Error(`Cannot rename core file: ${oldFile}`);
            if (updatedFiles[newFile]) throw new Error(`A file already exists at the new path: ${newFile}`);

            const fileContent = updatedFiles[oldFile];

            // Rebuild object to preserve order while changing key
            updatedFiles = Object.keys(updatedFiles).reduce((acc: ProjectFiles, key) => {
                if (key === oldFile) {
                    acc[newFile] = fileContent;
                } else {
                    acc[key] = updatedFiles[key];
                }
                return acc;
            }, {} as ProjectFiles);

            if (activeFile === oldFile) setActiveFile(newFile);
        } else if (action === 'delete' && oldFile) {
            if (!updatedFiles[oldFile]) throw new Error(`File ${oldFile} does not exist.`);
            if (CORE_FILES.includes(oldFile)) throw new Error(`Cannot delete core file: ${oldFile}.`);

            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            const { [oldFile]: deletedFile, ...rest } = updatedFiles;
            updatedFiles = rest;

            if (activeFile === oldFile) setActiveFile("/index.html");
        }

        // Update state, which triggers autosave
        setProjectFiles(updatedFiles);
    };

    const handleCodeChange = (newCode: string) => {
        setProjectFiles(prevFiles => ({
            ...prevFiles,
            [activeFile]: { ...prevFiles[activeFile], code: newCode },
        }));
    };

// --- Conditional Rendering ---

    if (!user) {
        // Show the login/register screen if no user is authenticated
        return <AuthModal onAuthSuccess={setUser} />;
    }

    if (isLoading) {
        return <div className="p-10 text-xl text-gray-500">Authenticating and Loading Your Project...</div>;
    }

// Determine the main theme classes
    const isDark = theme === 'dark';
    const mainThemeClasses = isDark ? "bg-gray-900 text-white" : "bg-gray-50 text-gray-800";
    const layoutThemeClasses = isDark ? "border-r border-gray-700" : "border-r border-gray-300";


    return (
        <div className={`h-screen flex flex-col ${mainThemeClasses}`}>

            <FileActionDialog
                action={dialogState.action}
                title={dialogState.title}
                message={dialogState.message}
                oldFilePath={dialogState.oldFilePath}
                newFilePathInput={dialogState.newFilePathInput}
                theme={theme}
                setDialogState={setDialogState}
                performAction={performFileAction}
            />

            <header className={`p-3 shadow-xl flex justify-between items-center ${isDark ? 'bg-gray-800' : 'bg-white'}`}>
                <h1 className="text-xl font-extrabold text-blue-500">CipherStudio (Authenticated)</h1>
                <span className={`text-sm font-mono opacity-80 ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                    Active File: {activeFile}
                </span>
            </header>

            <IdeControls
                userData={user} // Pass the dynamic user data
                isSaving={isSaving}
                theme={theme}
                setTheme={setTheme}
                setDialogState={setDialogState}
                handleManualSave={handleManualSave}
                handleLogout={handleLogout}
            />

            <main className="flex flex-grow overflow-hidden">

                {/* 1. File Explorer (Left Panel - 20% width) */}
                <div className={`w-1/5 flex-shrink-0 ${layoutThemeClasses}`}>
                    <FileExplorer
                        files={projectFiles}
                        activeFile={activeFile}
                        setActiveFile={setActiveFile}
                        theme={theme}
                    />
                </div>

                {/* 2. Code Editor (Center Panel - 40% width) */}
                <div className={`w-2/5 flex-shrink-0 ${layoutThemeClasses}`}>
                    <CodeEditor
                        activeFile={activeFile}
                        files={projectFiles}
                        onCodeChange={handleCodeChange}
                        theme={theme}
                    />
                </div>

                {/* 3. Live Preview (Right Panel - 40% width) */}
                <div className="w-2/5 flex-grow">
                    <LivePreview files={projectFiles} />
                </div>

            </main>
        </div>
    );
}