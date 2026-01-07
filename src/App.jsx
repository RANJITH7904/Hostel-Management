import React, { useState, useEffect } from 'react';

import { Home, Users, Building2, Calendar, AlertCircle, Megaphone, UserCheck, FileText, LogOut, Menu, X, Bell, Plus, Download, Edit, Trash2, Check, Eye, List, DoorOpen, DollarSign, Phone, Mail, MapPin } from 'lucide-react';


// --- FIREBASE IMPORTS ---
// NOTE: These imports are required for the code structure, but since you are running 
// without a backend, they will execute harmlessly as mock data is prioritized.
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged, signOut } from 'firebase/auth';
import { getFirestore, doc, onSnapshot, collection, addDoc, query, where, orderBy, serverTimestamp, setDoc, getDoc, getDocs } from 'firebase/firestore';

// --- MOCK CREDENTIALS ---
const MOCK_CREDENTIALS = {
  student: { username: 'student', password: 'password', name: 'Rahul Kumar', rollNo: 'CS21B1001', contact: '+91 99887 76655', email: 'rahul.k@uni.edu' },
  warden: { username: 'warden', password: 'admin', name: 'Dr. Neha Sharma', contact: '+91 99887 76655', email: 'warden.hostel@uni.edu', office: 'A-Block, Ground Floor' }
};

// --- MOCK UTILITIES (Stubs for the full functionality) ---

// Stub for fetchWithRetry (LLM function)
const fetchWithRetry = async (url, options, maxRetries = 3) => {
  // Since the user requested no backend, this will return mock data
  return { candidates: [{ content: { parts: [{ text: "Dear [Student Name], we have received your complaint regarding the maintenance issue. A technician has been dispatched to Room 305/A and is expected to resolve the issue within 24 hours. Thank you for your patience." }] } }] };
};

// --- HELPER COMPONENTS (Moved outside to prevent re-rendering/focus loss bugs) ---

const InputField = ({ label, name, value, onChange, type = "text", required = false }) => (
    <div>
        <label className="block text-sm font-semibold mb-1 text-gray-700">{label}</label>
        <input 
            type={type} 
            name={name} 
            value={value} 
            onChange={onChange} 
            required={required}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" 
        />
    </div>
);

const RoleButton = ({ role, selected, onClick }) => (
    <button
      onClick={onClick}
      className={`flex-1 p-5 rounded-xl border-2 text-center transition duration-300 ${
        selected 
          ? 'border-blue-600 bg-blue-50/50 text-blue-800 shadow-md' 
          : 'border-gray-300 bg-white text-gray-600 hover:border-blue-400'
      }`}
    >
      {role === 'student' ? <Users className="w-8 h-8 mx-auto mb-2" /> : <Building2 className="w-8 h-8 mx-auto mb-2" />}
      <span className="font-semibold capitalize">{role}</span>
    </button>
);

const LoginPage = ({ loginRole, setLoginRole, username, setUsername, password, setPassword, handleLogin, loginError }) => (
    <div className="flex items-center justify-center min-h-screen bg-gray-200 p-4">
      <div className="w-full max-w-md bg-white p-8 rounded-xl shadow-2xl space-y-8">
        <div className="text-center">
          <h1 className="text-4xl font-extrabold text-blue-700 mb-2">Hostel Login</h1>
          <p className="text-gray-500">Select your role and enter credentials.</p>
        </div>

        <div className="space-y-4">
            {/* Role Selection */}
          <div className="flex space-x-4">
            <RoleButton role="student" selected={loginRole === 'student'} onClick={() => setLoginRole('student')} />
            <RoleButton role="warden" selected={loginRole === 'warden'} onClick={() => setLoginRole('warden')} />
          </div>
          
          {/* Credentials Input */}
          <form className='space-y-4' onSubmit={(e) => { e.preventDefault(); handleLogin(loginRole); }}>
            <InputField 
                label="Username (e.g., student/warden)" 
                name="username" 
                value={username} 
                onChange={(e) => setUsername(e.target.value)} 
                required 
            />
            <InputField 
                label="Password (e.g., password/admin)" 
                name="password" 
                value={password} 
                onChange={(e) => setPassword(e.target.value)} 
                type="password" 
                required 
            />

            {loginError && (
                <div className="p-3 bg-red-100 text-red-700 rounded-lg text-sm font-medium border border-red-300">
                    {loginError}
                </div>
            )}

            <button
                type="submit"
                className={`w-full py-3 rounded-lg font-bold text-lg transition duration-300 ${
                loginRole === 'student' 
                    ? 'bg-blue-600 text-white hover:bg-blue-700' 
                    : 'bg-green-600 text-white hover:bg-green-700'
                } shadow-md`}
            >
                Log in as {loginRole === 'student' ? 'Student' : 'Admin'}
            </button>
          </form>
        </div>
      </div>
    </div>
);

// --- MAIN HOSTEL MANAGEMENT COMPONENT ---

const HostelManagementSystem = () => {
  // --- AUTH & FIREBASE STATE STUBS ---
  // These are required to prevent errors when calling mock data setup functions
  const [db, setDb] = useState(null);
  const [auth, setAuth] = useState(null);
  const [userId, setUserId] = useState('mock_user_1'); // Mock User ID
  const [isAuthReady, setIsAuthReady] = useState(true); // Always ready for mock
  
  // Login State
  const [isLoggedIn, setIsLoggedIn] = useState(false); 
  const [loginRole, setLoginRole] = useState('student'); 
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState(null);

  // App-specific state
  const [userRole, setUserRole] = useState('student'); 
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false); // No loading for mock data
  const [error, setError] = useState(null);
  
  // Modal States
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isAddStudentModalOpen, setIsAddStudentModalOpen] = useState(false);

  // AI-related states
  const [isAILoading, setIsAILoading] = useState(false);
  const [draftResponse, setDraftResponse] = useState(null);
  const [draftingComplaint, setDraftingComplaint] = useState(null);

  // Dynamic Data States
  const [studentData, setStudentData] = useState({ 
    name: MOCK_CREDENTIALS.student.name, 
    rollNo: MOCK_CREDENTIALS.student.rollNo, 
    room: '305', 
    block: 'A', 
    roomType: 'Shared', 
    attendance: 92, 
    roommates: [
      { name: 'Amit Shah', rollNo: 'CS21B1002', contact: '9876543210', joinDate: '2024-01-15' },
      { name: 'Vijay Singh', rollNo: 'CS21B1003', contact: '9876543211', joinDate: '2024-01-15' }
    ] 
  });
  
  // FIX 2: Correctly initialized mockStudentDirectory with all 3 residents
  const [mockStudentDirectory, setMockStudentDirectory] = useState([
    { id: 'S001', name: MOCK_CREDENTIALS.student.name, rollNo: MOCK_CREDENTIALS.student.rollNo, room: '305', contact: '9988776655', parentContact: '8877665544', userId: 'mock_user_1', createdAt: new Date() },
    { id: 'S002', name: 'Amit Shah', rollNo: 'CS21B1002', room: '305', contact: '9876543210', parentContact: '9876543210', userId: 'mock_user_2', createdAt: new Date() },
    { id: 'S003', name: 'Vijay Singh', rollNo: 'CS21B1003', room: '305', contact: '9876543211', parentContact: '9876543211', userId: 'mock_user_3', createdAt: new Date() },
  ]);
  
  const [complaints, setComplaints] = useState([
    { id: 'C001', studentId: 'mock_user_1', studentName: 'Rahul Kumar', date: '2025-10-10', type: 'Maintenance', status: 'Pending', remarks: 'Fan not working in my room, making loud noise.', room: '305', block: 'A', createdAt: new Date(Date.now() - 86400000) },
    { id: 'C002', studentId: 'mock_user_1', studentName: 'Rahul Kumar', date: '2025-10-08', type: 'Water', status: 'Resolved', remarks: 'Low water pressure in the washroom - Fixed', room: '305', block: 'A', createdAt: new Date(Date.now() - 172800000) }
  ]);
  
  const [announcements, setAnnouncements] = useState([
    { id: 'A001', title: 'Mandatory Fire Drill', content: 'A fire drill will be held on Friday at 4 PM. All residents must evacuate.', postedBy: 'Dr. Neha Sharma', date: '2025-10-14', createdAt: new Date(Date.now() - 3600000) }
  ]);
  
  const [newComplaint, setNewComplaint] = useState({ category: 'Maintenance', description: '' });
  const [newAnnouncement, setNewAnnouncement] = useState({ title: '', content: '' });

  // Mock Data
  const [wardenData] = useState(MOCK_CREDENTIALS.warden);
  const [roomsData] = useState([
    { number: '101', block: 'A', type: 'Single', capacity: 1, occupants: 1, status: 'Occupied' },
    { number: '102', block: 'A', type: 'Shared', capacity: 3, occupants: 2, status: 'Partial' },
    { number: '103', block: 'A', type: 'Shared', capacity: 3, occupants: 0, status: 'Vacant' },
    { number: '201', block: 'B', type: 'Single', capacity: 1, occupants: 1, status: 'Occupied' },
  ]);
  const [visitorsLog, setVisitorsLog] = useState([
    { id: 'V001', name: 'Suresh Bhat', relation: 'Father', status: 'Approved', time: '10:00 AM', studentId: MOCK_CREDENTIALS.student.rollNo, studentName: MOCK_CREDENTIALS.student.name, room: '305', date: '2025-10-14' },
    { id: 'V002', name: 'Priya Verma', relation: 'Friend', status: 'Pending', time: '12:30 PM', studentId: 'CS21B1002', studentName: 'Amit Shah', room: '305', date: '2025-10-15' },
    { id: 'V003', name: 'Vivek K', relation: 'Sibling', status: 'Pending', time: '04:00 PM', studentId: MOCK_CREDENTIALS.student.rollNo, studentName: MOCK_CREDENTIALS.student.name, room: '305', date: '2025-10-15' },
  ]);

  // --- 1. FIREBASE INITIALIZATION STUB ---
  useEffect(() => {
    // This effect is mostly a stub to prevent errors from missing FireBase functions
    // In a real app, this initializes Firebase and handles auth state.
    setDb({ mock: true }); // Mock DB object
    setAuth({ currentUser: { uid: userId } }); // Mock Auth object
    // No need for sign in logic since we handle login via MOCK_CREDENTIALS state
  }, []);

  // --- 2. DATA FETCHING STUB (Mock Data is used directly) ---
  useEffect(() => {
    // This effect is intentionally empty as mock data is handled in useState
    // and is not being fetched from an external source.
  }, [isAuthReady, db, userId]);

  // --- LLM FUNCTION (Warden Only) ---
  const handleDraftWardenResponse = async (complaint) => {
    setDraftingComplaint(complaint);
    setDraftResponse('Generating professional response...');
    setIsAILoading(true);

    // Mock API call since no actual API key/endpoint is available
    try {
        const result = await fetchWithRetry(
            'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent',
            { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) }
        );
        
        const text = result.candidates?.[0]?.content?.parts?.[0]?.text;
        
        // Replace placeholder with actual data in the mock response
        const mockText = text.replace('[Student Name]', complaint.studentName)
                             .replace('Room 305/A', `${complaint.room}/${complaint.block}`)
                             .replace('maintenance issue', complaint.type.toLowerCase() + ' issue');
        
        if (mockText) {
            setDraftResponse(mockText);
        } else {
            setDraftResponse('Failed to generate response due to an unknown API error.');
        }
    } catch (e) {
        console.error("AI Draft Error:", e);
        setDraftResponse('Connection error: Could not reach the AI service or internal mock error.');
    } finally {
        setIsAILoading(false);
    }
  };


  // --- LOGIN/LOGOUT & UTILITY FUNCTIONS ---

  const handleLogin = (role) => {
    setLoginError(null);
    const mockUser = MOCK_CREDENTIALS[role];

    if (!mockUser) {
        setLoginError('System error: Selected role credentials not found.');
        return;
    }

    if (username === mockUser.username && password === mockUser.password) {
      // SUCCESSFUL LOGIN
      setUserRole(role);
      setIsLoggedIn(true);
      setActiveTab('dashboard');
      setUsername('');
      setPassword('');
    } else {
      setLoginError('Invalid credentials for selected role.');
      setPassword('');
    }
  };

  const handleLogout = () => {
    setIsLoggedIn(false); 
    setActiveTab('dashboard');
    setUserRole('student'); // Reset role
    // In a real app, you would call signOut(auth) here.
  };

  const getInitials = (name) => {
    if (!name || typeof name !== 'string' || name.trim() === 'Loading...') return 'NA';
    const parts = name.trim().split(/\s+/).filter(p => p.length > 0);
    
    if (parts.length === 0) return 'NA';
    
    const firstInitial = parts[0][0];
    const lastInitial = parts.length > 1 ? parts[parts.length - 1][0] : '';
    
    return (firstInitial + lastInitial).toUpperCase();
  };

  // Student action: Submit New Complaint (MOCK DB UPDATE)
  const handleSubmitComplaint = () => {
    if (newComplaint.description.trim()) {
      const newId = `C${String(complaints.length + 1).padStart(3, '0')}`;
      const complaintData = {
        id: newId,
        studentId: userId,
        studentName: studentData.name,
        date: new Date().toISOString().split('T')[0],
        type: newComplaint.category,
        status: 'Pending',
        remarks: newComplaint.description,
        subject: newComplaint.category + " Issue",
        room: studentData.room,
        block: studentData.block,
        createdAt: new Date(),
      };

      setComplaints(prev => [complaintData, ...prev]);
      setNewComplaint({ category: 'Maintenance', description: '' });
      alert("Complaint submitted successfully! The warden has been notified.");
    }
  };
  
  // Student action: Submit Visitor Request (MOCK DB UPDATE)
  const handleSubmitVisitorRequest = (e) => {
    e.preventDefault(); 
    const formData = new FormData(e.target);
    const visitorName = formData.get('visitorName');
    const relation = formData.get('relationship');
    const dateTime = formData.get('dateTime');

    if (visitorName && relation && dateTime) {
        const dateObj = new Date(dateTime);
        const newVisitor = {
            id: `V${String(visitorsLog.length + 1).padStart(3, '0')}`,
            name: visitorName,
            relation: relation,
            status: 'Pending',
            time: dateObj.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
            date: dateObj.toISOString().split('T')[0],
            studentId: studentData.rollNo,
            studentName: studentData.name,
            room: studentData.room,
        };
        setVisitorsLog(prev => [newVisitor, ...prev]);
        e.target.reset(); 
        alert("Visitor request submitted successfully! Awaiting warden approval.");
    }
  };

  // Warden action: Save New Student (MOCK DB UPDATE)
  const handleAddStudentSubmit = (newStudentDetails) => {
    const newStudent = {
      id: `S${String(mockStudentDirectory.length + 1).padStart(3, '0')}`,
      name: newStudentDetails.name,
      rollNo: newStudentDetails.rollNumber,
      room: newStudentDetails.roomNumber,
      contact: newStudentDetails.contactNumber,
      parentContact: newStudentDetails.parentsContactNumber,
      userId: `mock_user_${mockStudentDirectory.length + 1}`,
      createdAt: new Date(),
    };
    
    setMockStudentDirectory(prev => [newStudent, ...prev]);
    alert(`Student ${newStudent.name} added to directory.`);
    setIsAddStudentModalOpen(false);
  };

  // Warden action: Resolve Complaint (FIXED MOCK DB UPDATE)
  const handleResolveComplaint = (complaintId) => {
    if (!complaintId) {
        console.error("Error resolving complaint: Complaint ID is missing.");
        return;
    }
    
    setComplaints(prev => prev.map(c => 
        c.id === complaintId ? { ...c, status: 'Resolved', resolvedAt: new Date().toISOString() } : c
    ));
    console.log(`Complaint ${complaintId} successfully marked as resolved.`);
  };
  
  // Warden action: Approve/Decline Visitor (MOCK DB UPDATE)
  const handleVisitorAction = (visitorId, newStatus) => {
    setVisitorsLog(prev => prev.map(v => 
        v.id === visitorId ? { ...v, status: newStatus } : v
    ));
    console.log(`Visitor ${visitorId} status updated to ${newStatus}.`);
  };

  // Warden action: Post New Announcement (MOCK DB UPDATE)
  const handlePostAnnouncement = () => {
    if (newAnnouncement.title.trim() && newAnnouncement.content.trim()) {
      const newId = `A${String(announcements.length + 1).padStart(3, '0')}`;
      const newAnn = {
        id: newId,
        title: newAnnouncement.title,
        content: newAnnouncement.content,
        postedBy: wardenData.name,
        date: new Date().toISOString().split('T')[0],
        createdAt: new Date(),
      };
      setAnnouncements(prev => [newAnn, ...prev]);
      setNewAnnouncement({ title: '', content: '' });
      alert("Announcement posted successfully!");
    }
  };
  
  // --- MENU ITEMS ---
  const studentMenuItems = [
    { id: 'dashboard', icon: Home, label: 'Dashboard' },
    { id: 'room', icon: Building2, label: 'Room Details' },
    { id: 'attendance', icon: Calendar, label: 'Attendance' },
    { id: 'complaints', icon: AlertCircle, label: 'Complaints' },
    { id: 'announcements', icon: Megaphone, label: 'Announcements' },
    { id: 'visitors', icon: UserCheck, label: 'Visitors' },
  ];

  const wardenMenuItems = [
    { id: 'dashboard', icon: Home, label: 'Dashboard' },
    { id: 'students', icon: Users, label: 'Students' },
    { id: 'rooms', icon: Building2, label: 'Rooms' },
    { id: 'complaints', icon: AlertCircle, label: 'Complaints' },
    { id: 'visitors', icon: UserCheck, label: 'Visitor Approval' }, 
    { id: 'announcements', icon: Megaphone, label: 'Post Announcement' },
    { id: 'reports', icon: FileText, label: 'Reports' }
  ];

  const menuItems = userRole === 'student' ? studentMenuItems : wardenMenuItems;

  // --- MODAL COMPONENTS (WardenDraftModal, NotificationModal, AddStudentModal) ---

  const WardenDraftModal = () => {
    if (!draftingComplaint) return null;

    const Complaint = draftingComplaint;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg p-6 space-y-4">
                <h3 className="text-xl font-bold text-blue-700 flex items-center gap-2 border-b pb-2">
                    AI Drafted Response
                </h3>
                <p className='text-sm text-gray-500'>
                    Draft for Complaint ID: <span className='font-mono text-blue-600'>{Complaint.id.substring(0, 8)}...</span>
                </p>
                
                <div className="bg-gray-100 p-4 rounded-lg border border-gray-300 min-h-[100px]">
                    {isAILoading ? (
                        <div className="flex items-center justify-center h-full">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                            <p className="ml-3 text-blue-600">Drafting...</p>
                        </div>
                    ) : (
                        <p className="text-gray-800 whitespace-pre-wrap">{draftResponse}</p>
                    )}
                </div>

                <div className="flex justify-end gap-3 pt-2">
                    <button
                        onClick={() => {
                            const tempTextArea = document.createElement('textarea');
                            tempTextArea.value = draftResponse;
                            document.body.appendChild(tempTextArea);
                            tempTextArea.select();
                            document.execCommand('copy');
                            document.body.removeChild(tempTextArea);
                            alert('Response copied to clipboard!');
                        }}
                        disabled={isAILoading || !draftResponse || draftResponse.startsWith('Generating')}
                        className="bg-gray-200 text-gray-700 px-4 py-2 rounded-lg font-semibold hover:bg-gray-300 transition"
                    >
                        Copy to Clipboard
                    </button>
                    <button
                        onClick={() => { setDraftingComplaint(null); setDraftResponse(null); }}
                        className="bg-blue-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-blue-700 transition"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
  };
  
  const NotificationModal = () => {
    const notifications = announcements.slice(0, 3).map(a => ({
        type: 'Announcement',
        message: a.title,
        id: a.id,
        date: a.date,
        icon: Megaphone,
        color: 'bg-green-100 text-green-800'
    }));

    const pendingComplaints = complaints.filter(c => c.status === 'Pending').slice(0, 3).map(c => ({
        type: 'Pending Complaint',
        message: `${c.type} in Room ${c.room}: ${c.remarks.substring(0, 30)}...`,
        id: c.id,
        date: c.date,
        icon: AlertCircle,
        color: 'bg-orange-100 text-orange-800'
    }));
    
    // Pending Visitor Notifications
    const pendingVisitors = visitorsLog.filter(v => v.status === 'Pending').slice(0, 3).map(v => ({
        type: 'Visitor Request',
        message: `${v.name} for ${v.studentName} (Room ${v.room})`,
        id: v.id,
        date: v.date,
        icon: UserCheck,
        color: 'bg-indigo-100 text-indigo-800'
    }));


    const relevantNotifications = userRole === 'student' 
        ? notifications 
        : [...pendingComplaints, ...notifications, ...pendingVisitors].sort((a, b) => new Date(b.date) - new Date(a.date));

    return (
        <div className="fixed inset-0 bg-black bg-opacity-30 z-50 flex items-start justify-end p-4 lg:p-12 pt-20" onClick={() => setIsNotificationOpen(false)}>
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm md:max-w-md" onClick={e => e.stopPropagation()}>
                <div className='p-5 border-b flex justify-between items-center'>
                    <h3 className="text-xl font-bold text-gray-800">Notifications</h3>
                    <button onClick={() => setIsNotificationOpen(false)}><X className='w-5 h-5 text-gray-500'/></button>
                </div>
                <div className='max-h-[60vh] overflow-y-auto p-4 space-y-3'>
                    {relevantNotifications.length > 0 ? relevantNotifications.map((notif) => (
                        <div key={notif.id} className={`p-3 rounded-lg flex gap-3 ${notif.color}`}>
                            <notif.icon className='w-5 h-5 flex-shrink-0 mt-1'/>
                            <div>
                                <p className='font-semibold text-sm'>{notif.type}</p>
                                <p className='text-xs'>{notif.message}</p>
                                <p className='text-[10px] opacity-75 mt-1'>{notif.date}</p>
                            </div>
                        </div>
                    )) : (
                        <p className='text-center text-gray-500 py-6'>No new notifications.</p>
                    )}
                </div>
            </div>
        </div>
    );
  }

  const AddStudentModal = () => {
    const [formData, setFormData] = useState({
      name: '',
      contactNumber: '',
      roomNumber: '',
      rollNumber: '',
      parentsContactNumber: '',
    });
    const [isSaving, setIsSaving] = useState(false);

    const handleChange = (e) => {
      setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
      e.preventDefault();
      setIsSaving(true);
      await handleAddStudentSubmit(formData);
      setIsSaving(false);
      setFormData({ name: '', contactNumber: '', roomNumber: '', rollNumber: '', parentsContactNumber: '' });
    };

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4" onClick={() => setIsAddStudentModalOpen(false)}>
        <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg" onClick={e => e.stopPropagation()}>
            <div className='p-6 border-b'>
                <h3 className="text-2xl font-bold text-blue-700">Add New Student</h3>
            </div>
            
            <form onSubmit={handleSubmit} className='p-6 space-y-4'>
                <InputField label="Full Name" name="name" value={formData.name} onChange={handleChange} required />
                <div className='grid grid-cols-2 gap-4'>
                    <InputField label="Roll Number" name="rollNumber" value={formData.rollNumber} onChange={handleChange} required />
                    <InputField label="Room Number" name="roomNumber" value={formData.roomNumber} onChange={handleChange} required />
                </div>
                <InputField label="Contact Number (Student)" name="contactNumber" value={formData.contactNumber} onChange={handleChange} type="tel" required />
                <InputField label="Parents Contact Number" name="parentsContactNumber" value={formData.parentsContactNumber} onChange={handleChange} type="tel" required />

                <div className="flex justify-end gap-3 pt-2">
                    <button
                        type="button"
                        onClick={() => setIsAddStudentModalOpen(false)}
                        className="bg-gray-200 text-gray-700 px-4 py-2 rounded-lg font-semibold hover:bg-gray-300 transition"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={isSaving}
                        className="bg-green-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-green-700 transition flex items-center justify-center gap-2"
                    >
                        {isSaving ? (
                            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                        ) : (
                            <Plus className='w-4 h-4' />
                        )}
                        {isSaving ? 'Adding...' : 'Add Student'}
                    </button>
                </div>
            </form>
        </div>
      </div>
    );
  };

  // --- RENDER CONTENT FUNCTIONS ---

  // Student: Dashboard View
  const renderStudentDashboard = () => {
    const studentComplaints = complaints.filter(c => c.studentId === userId);
    const pendingCount = studentComplaints.filter(c => c.status === 'Pending').length;
    
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {/* Metric Cards */}
        <div className="bg-white p-6 rounded-xl shadow-lg border-l-4 border-blue-500 transform transition duration-300 hover:scale-[1.02]">
          <h3 className="text-lg font-semibold mb-2">Room Details</h3>
          <p className="text-3xl font-bold text-blue-600">Room {studentData.room}</p>
          <p className="text-gray-600">Block {studentData.block} - {studentData.roomType}</p>
        </div>
        
        <div className="bg-white p-6 rounded-xl shadow-lg border-l-4 border-green-500 transform transition duration-300 hover:scale-[1.02]">
          <h3 className="text-lg font-semibold mb-2">Attendance</h3>
          <p className="text-3xl font-bold text-green-600">{studentData.attendance}%</p>
          <p className="text-gray-600">This Semester</p>
        </div>
        
        <div className="bg-white p-6 rounded-xl shadow-lg border-l-4 border-orange-500 transform transition duration-300 hover:scale-[1.02]">
          <h3 className="text-lg font-semibold mb-2">Pending Complaints</h3>
          <p className="text-3xl font-bold text-orange-600">{pendingCount}</p>
          <p className="text-gray-600">Awaiting Resolution</p>
        </div>

        {/* Warden Contact Information */}
        <div className="bg-white p-6 rounded-xl shadow-lg border-l-4 border-purple-500">
          <h3 className="text-xl font-bold mb-4 flex items-center gap-2 text-purple-700">
            <Users className='w-5 h-5'/> Warden Contact
          </h3>
          <div className="space-y-3 text-gray-700">
            <p className="font-semibold text-lg">{wardenData.name}</p>
            <div className="flex items-center gap-2 text-sm">
              <Phone className="w-4 h-4 text-purple-500"/>
              <a href={`tel:${wardenData.contact}`} className="hover:underline">{wardenData.contact}</a>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <Mail className="w-4 h-4 text-purple-500"/>
              <a href={`mailto:${wardenData.email}`} className="hover:underline">{wardenData.email}</a>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <MapPin className="w-4 h-4 text-purple-500"/>
              <span>{wardenData.office}</span>
            </div>
          </div>
        </div>

        {/* Roommates Card - spans wider on small screens */}
        <div className="bg-white p-6 rounded-xl shadow-lg col-span-full xl:col-span-4">
          <h3 className="text-xl font-bold mb-4">Roommates</h3>
          <div className="space-y-3">
            {studentData.roommates.length > 0 ? studentData.roommates.map((mate, idx) => (
              <div key={idx} className="flex justify-between items-center p-4 bg-gray-50 hover:bg-gray-100 rounded-lg transition duration-150">
                <div className='flex items-center gap-3'>
                    <Users className="w-5 h-5 text-blue-500"/>
                  <div>
                    <p className="font-medium text-gray-800">{mate.name}</p>
                    <p className="text-sm text-gray-600">{mate.rollNo}</p>
                  </div>
                </div>
                <p className="text-sm text-blue-600 font-medium">{mate.contact}</p>
              </div>
            )) : <p className="text-gray-500">No roommates found.</p>}
          </div>
        </div>
      </div>
    );
  };
  
  // Student: Complaints View
  const renderStudentComplaints = () => {
    const studentComplaints = complaints.filter(c => c.studentId === userId);
    return (
      <div className="space-y-8">
        <div className="bg-white p-8 rounded-xl shadow-lg">
          <h3 className="text-2xl font-bold text-blue-700 mb-6 border-b pb-2">Submit New Complaint</h3>
          
          <div className="space-y-5">
            <div>
              <label className="block text-sm font-semibold mb-2 text-gray-700">Category</label>
              <select 
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition duration-150"
                value={newComplaint.category}
                onChange={(e) => setNewComplaint({...newComplaint, category: e.target.value})}
              >
                <option>Maintenance</option>
                <option>Water</option>
                <option>Electricity</option>
                <option>Cleaning</option>
                <option>Room Change</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold mb-2 text-gray-700">Description</label>
              <textarea 
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition duration-150"
                rows="4"
                placeholder="Describe your complaint in detail..."
                value={newComplaint.description}
                onChange={(e) => setNewComplaint({...newComplaint, description: e.target.value})}
              />
            </div>

            <button 
              onClick={handleSubmitComplaint}
              className="w-full bg-blue-600 text-white px-6 py-3 rounded-lg font-bold hover:bg-blue-700 flex items-center justify-center gap-2 transition duration-150 shadow-md transform hover:scale-[1.01]"
              disabled={!newComplaint.description.trim()}
            >
              <Plus className="w-5 h-5" />
              Submit Complaint
            </button>
          </div>
        </div>

        {/* My Complaints List */}
        <div className="bg-white p-8 rounded-xl shadow-lg">
          <h3 className="text-2xl font-bold text-blue-700 mb-6 border-b pb-2">My Complaint History</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left rounded-lg overflow-hidden">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-6 py-3 text-sm font-bold text-gray-600">ID</th>
                  <th className="px-6 py-3 text-sm font-bold text-gray-600">Date</th>
                  <th className="px-6 py-3 text-sm font-bold text-gray-600">Type</th>
                  <th className="px-6 py-3 text-sm font-bold text-gray-600">Status</th>
                  <th className="px-6 py-3 text-sm font-bold text-gray-600">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {studentComplaints.length > 0 ? studentComplaints.map((complaint) => (
                  <tr key={complaint.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 font-medium text-blue-600">{complaint.id.substring(0, 8)}...</td>
                    <td className="px-6 py-4">{complaint.date}</td>
                    <td className="px-6 py-4">{complaint.type}</td>
                    <td className="px-6 py-4">
                      <span className={`px-4 py-1 rounded-full text-xs font-semibold ${
                        complaint.status === 'Resolved' ? 'bg-green-100 text-green-800' : 'bg-orange-100 text-orange-800'
                      }`}>
                        {complaint.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 truncate max-w-xs">{complaint.remarks}</td>
                  </tr>
                )) : (
                  <tr><td colSpan="5" className="text-center py-6 text-gray-500">No complaints submitted yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // Warden: Students View
  const renderWardenStudents = () => (
    <div className="bg-white p-8 rounded-xl shadow-lg">
      <div className="flex justify-between items-center mb-6 border-b pb-4">
        <h3 className="text-2xl font-bold text-blue-700">Student Directory ({mockStudentDirectory.length})</h3>
        <button 
            onClick={() => setIsAddStudentModalOpen(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2 font-semibold shadow-md"
        >
          <Plus className="w-4 h-4" />
          Add Student
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left rounded-lg overflow-hidden">
          <thead className="bg-gray-100 text-gray-700">
            <tr>
              <th className="px-6 py-3 text-sm font-bold">Name</th>
              <th className="px-6 py-3 text-sm font-bold">Roll No</th>
              <th className="px-6 py-3 text-sm font-bold">Room</th>
              <th className="px-6 py-3 text-sm font-bold">Student Contact</th>
              <th className="px-6 py-3 text-sm font-bold">Parent Contact</th>
              <th className="px-6 py-3 text-sm font-bold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {mockStudentDirectory.map(student => (
                 <tr key={student.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 font-medium">{student.name}</td>
                    <td className="px-6 py-4">{student.rollNumber || student.rollNo}</td>
                    <td className="px-6 py-4">{student.roomNumber || student.room}</td>
                    <td className="px-6 py-4">{student.contact || student.contactNumber}</td>
                    <td className="px-6 py-4">{student.parentContact || student.parentsContactNumber || 'N/A'}</td>
                    <td className="px-6 py-4">
                        <div className="flex gap-3">
                            <button className="text-blue-600 hover:text-blue-800 transition"><Eye className="w-5 h-5" /></button>
                            <button className="text-green-600 hover:text-green-800 transition"><Edit className="w-5 h-5" /></button>
                            <button className="text-red-600 hover:text-red-800 transition"><Trash2 className="w-5 h-5" /></button>
                        </div>
                    </td>
                </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
  
  // Warden: Visitor Approval View
  const renderWardenVisitors = () => {
    const pendingVisitors = visitorsLog.filter(v => v.status === 'Pending');
    const approvedVisitors = visitorsLog.filter(v => v.status === 'Approved' || v.status === 'Declined');

    return (
        <div className='space-y-8'>
            {/* Pending Requests */}
            <div className="bg-white p-8 rounded-xl shadow-lg">
                <h3 className="text-2xl font-bold text-blue-700 mb-6 border-b pb-4">Pending Visitor Requests ({pendingVisitors.length})</h3>
                <div className="overflow-x-auto">
                    <table className="w-full text-left rounded-lg overflow-hidden">
                        <thead className="bg-orange-100 text-orange-800">
                            <tr>
                                <th className="px-6 py-3 text-sm font-bold">Visitor Name</th>
                                <th className="px-6 py-3 text-sm font-bold">Student/Room</th>
                                <th className="px-6 py-3 text-sm font-bold">Relation</th>
                                <th className="px-6 py-3 text-sm font-bold">Date/Time</th>
                                <th className="px-6 py-3 text-sm font-bold">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {pendingVisitors.length > 0 ? pendingVisitors.map((visitor) => (
                                <tr key={visitor.id} className="hover:bg-yellow-50">
                                    <td className="px-6 py-4 font-medium">{visitor.name}</td>
                                    <td className="px-6 py-4">{visitor.studentName} (Rm {visitor.room})</td>
                                    <td className="px-6 py-4">{visitor.relation}</td>
                                    <td className="px-6 py-4">{visitor.date} @ {visitor.time}</td>
                                    <td className="px-6 py-4">
                                        <div className="flex gap-2">
                                            <button 
                                                onClick={() => handleVisitorAction(visitor.id, 'Approved')}
                                                className="text-green-600 hover:text-green-800 transition bg-green-50 p-2 rounded-full shadow-sm"
                                                title="Approve Request"
                                            >
                                                <Check className="w-5 h-5" />
                                            </button>
                                            <button 
                                                onClick={() => handleVisitorAction(visitor.id, 'Declined')}
                                                className="text-red-600 hover:text-red-800 transition bg-red-50 p-2 rounded-full shadow-sm"
                                                title="Decline Request"
                                            >
                                                <X className="w-5 h-5" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            )) : (
                                <tr><td colSpan="5" className="text-center py-6 text-gray-500">No pending visitor requests.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Approved/Declined Log */}
            <div className="bg-white p-8 rounded-xl shadow-lg">
                <h3 className="text-2xl font-bold text-blue-700 mb-6 border-b pb-4">Visitor History Log ({approvedVisitors.length})</h3>
                <div className="overflow-x-auto">
                    <table className="w-full text-left rounded-lg overflow-hidden">
                        <thead className="bg-gray-100">
                            <tr>
                                <th className="px-6 py-3 text-sm font-bold text-gray-600">Visitor Name</th>
                                <th className="px-6 py-3 text-sm font-bold text-gray-600">Student/Room</th>
                                <th className="px-6 py-3 text-sm font-bold text-gray-600">Relation</th>
                                <th className="px-6 py-3 text-sm font-bold text-gray-600">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {approvedVisitors.map((visitor) => (
                                <tr key={visitor.id} className="hover:bg-gray-50">
                                    <td className="px-6 py-4">{visitor.name}</td>
                                    <td className="px-6 py-4">{visitor.studentName} (Rm {visitor.room})</td>
                                    <td className="px-6 py-4">{visitor.relation}</td>
                                    <td className="px-6 py-4">
                                        <span className={`px-4 py-1 rounded-full text-xs font-semibold ${
                                            visitor.status === 'Approved' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                                        }`}>
                                            {visitor.status}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
  };


  // Main render logic (condensed)
  const renderContent = () => {
    if (userRole === 'student') {
      switch(activeTab) {
        case 'dashboard': return renderStudentDashboard();
        case 'room':
          return (
            <div className="space-y-8">
              {/* Room Info */}
              <div className="bg-white p-8 rounded-xl shadow-lg">
                <h3 className="text-2xl font-bold text-blue-700 mb-6 border-b pb-2">Room Information</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                  {Object.entries({
                    'Room Number': studentData.room,
                    'Block': studentData.block,
                    'Type': studentData.roomType,
                    'Occupancy': `${studentData.roommates.length + 1}/3` 
                  }).map(([label, value]) => (
                    <div key={label} className="p-3 border rounded-lg bg-blue-50/50">
                      <p className="text-blue-600 text-sm font-semibold">{label}</p>
                      <p className="font-extrabold text-xl text-gray-800 mt-1">{value}</p>
                    </div>
                  ))}
                </div>
              </div>
              {/* Roommate Table */}
              <div className="bg-white p-8 rounded-xl shadow-lg">
                <h3 className="text-2xl font-bold text-blue-700 mb-6 border-b pb-2">Roommate Details</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left rounded-lg overflow-hidden">
                    <thead className="bg-blue-100 text-blue-800">
                      <tr>
                        <th className="px-6 py-3 text-sm font-bold">Name</th>
                        <th className="px-6 py-3 text-sm font-bold">Roll No</th>
                        <th className="px-6 py-3 text-sm font-bold">Contact</th>
                        <th className="px-6 py-3 text-sm font-bold">Join Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {studentData.roommates.map((mate, idx) => (
                        <tr key={idx} className="hover:bg-gray-50 transition duration-150">
                          <td className="px-6 py-4 font-medium">{mate.name}</td>
                          <td className="px-6 py-4 text-gray-600">{mate.rollNo}</td>
                          <td className="px-6 py-4 text-gray-600">{mate.contact}</td>
                          <td className="px-6 py-4 text-gray-600">{mate.joinDate}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
        case 'attendance':
          return (
            <div className="bg-white p-8 rounded-xl shadow-lg">
              <div className="flex justify-between items-center mb-6 border-b pb-4">
                <h3 className="text-2xl font-bold text-blue-700">Monthly Attendance Overview</h3>
                <button className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-blue-700 transition duration-150 shadow-md">
                  <Download className="w-4 h-4" />
                  Download Report
                </button>
              </div>
              <div className="text-center py-10 border-4 border-dashed border-blue-200 rounded-xl bg-blue-50/50">
                <p className="text-7xl font-extrabold text-green-600">{studentData.attendance}%</p>
                <p className="text-gray-600 mt-3 text-xl">Current Attendance Percentage</p>
                <p className="text-sm text-gray-500">Data for October 2025</p>
              </div>
              <div className="grid grid-cols-3 gap-6 mt-8">
                <div className="text-center p-5 bg-green-100/70 rounded-lg shadow-sm">
                  <p className="text-3xl font-bold text-green-700">28</p>
                  <p className="text-sm text-gray-700 mt-1">Days Present</p>
                </div>
                <div className="text-center p-5 bg-red-100/70 rounded-lg shadow-sm">
                  <p className="text-3xl font-bold text-red-700">2</p>
                  <p className="text-sm text-gray-700 mt-1">Days Absent</p>
                </div>
                <div className="text-center p-5 bg-yellow-100/70 rounded-lg shadow-sm">
                  <p className="text-3xl font-bold text-yellow-700">1</p>
                  <p className="text-sm text-gray-700 mt-1">Days on Leave</p>
                </div>
              </div>
            </div>
          );
        case 'complaints': return renderStudentComplaints();
        case 'announcements':
          return (
            <div className="bg-white p-8 rounded-xl shadow-lg">
              <h3 className="text-2xl font-bold text-blue-700 mb-6 border-b pb-4">Hostel Announcements</h3>
              <div className="space-y-4">
                {announcements.length > 0 ? announcements.map(ann => (
                  <div key={ann.id} className="p-4 bg-blue-50 border-l-4 border-blue-500 rounded-lg shadow-sm">
                    <div className='flex justify-between items-start'>
                        <p className="text-lg font-bold text-blue-800">{ann.title}</p>
                        <span className='text-xs text-gray-500'>{ann.date}</span>
                    </div>
                    <p className="text-gray-700 mt-2">{ann.content}</p>
                    <p className='text-xs text-gray-500 mt-2'>Posted By: {ann.postedBy}</p>
                  </div>
                )) : (
                    <p className="text-gray-500 text-center py-6">No official announcements currently posted.</p>
                )}
              </div>
            </div>
          );
        case 'visitors':
          return (
            <div className="space-y-8">
                <div className="bg-white p-8 rounded-xl shadow-lg">
                    <h3 className="text-2xl font-bold text-blue-700 mb-6 border-b pb-4">Request Visitor Pass</h3>
                    <form onSubmit={handleSubmitVisitorRequest} className='space-y-4'>
                        <div>
                            <label className="block text-sm font-semibold mb-2 text-gray-700">Visitor Name</label>
                            <input type='text' name="visitorName" placeholder='e.g., Mom / Sister / Friend' className="w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" required />
                        </div>
                        <div>
                            <label className="block text-sm font-semibold mb-2 text-gray-700">Relationship</label>
                            <select name="relationship" className="w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" required>
                                <option value="">Select relationship...</option>
                                <option>Parent/Guardian</option>
                                <option>Sibling</option>
                                <option>Friend (same gender)</option>
                                <option>Other Relative</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-semibold mb-2 text-gray-700">Date/Time</label>
                            <input type='datetime-local' name="dateTime" className="w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" required />
                        </div>
                        <button type="submit" className="w-full bg-blue-600 text-white px-6 py-3 rounded-lg font-bold hover:bg-blue-700 transition shadow-md">
                            Submit Request
                        </button>
                    </form>
                </div>
                <div className="bg-white p-8 rounded-xl shadow-lg">
                    <h3 className="text-2xl font-bold text-blue-700 mb-6 border-b pb-4">My Visitor Log</h3>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left rounded-lg overflow-hidden">
                            <thead className="bg-gray-100">
                              <tr>
                                <th className="px-6 py-3 text-sm font-bold text-gray-600">Name</th>
                                <th className="px-6 py-3 text-sm font-bold text-gray-600">Relation</th>
                                <th className="px-6 py-3 text-sm font-bold text-gray-600">Time</th>
                                <th className="px-6 py-3 text-sm font-bold text-gray-600">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {visitorsLog.filter(v => v.studentId === studentData.rollNo).map((log) => (
                                    <tr key={log.id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4">{log.name}</td>
                                        <td className="px-6 py-4">{log.relation}</td>
                                        <td className="px-6 py-4">{log.time}</td>
                                        <td className="px-6 py-4">
                                            <span className={`px-4 py-1 rounded-full text-xs font-semibold ${
                                                log.status === 'Approved' ? 'bg-green-100 text-green-800' : 
                                                log.status === 'Pending' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'
                                            }`}>
                                                {log.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
          );
        
        default:
          return <div className="bg-white p-8 rounded-xl shadow-lg text-center text-gray-500">Content for {activeTab} is under development.</div>;
      }
    } else { // Warden Role
      const totalStudents = mockStudentDirectory.length; 
      const roomsOccupied = roomsData.filter(r => r.occupants > 0).length;
      const pendingComplaintsCount = complaints.filter(c => c.status === 'Pending').length;
      const pendingVisitorsCount = visitorsLog.filter(v => v.status === 'Pending').length;
      
      switch(activeTab) {
        case 'dashboard':
          return (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Cards */}
              <div className="bg-white p-6 rounded-xl shadow-lg border-l-4 border-blue-600">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-600 text-sm font-semibold">Total Students</p>
                    <p className="text-4xl font-bold text-blue-700 mt-1">{totalStudents}</p>
                  </div>
                  <Users className="w-12 h-12 text-blue-500 opacity-20" />
                </div>
              </div>

              <div className="bg-white p-6 rounded-xl shadow-lg border-l-4 border-green-600">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-600 text-sm font-semibold">Rooms Occupied</p>
                    <p className="text-4xl font-bold text-green-700 mt-1">{roomsOccupied}/{roomsData.length}</p>
                  </div>
                  <Building2 className="w-12 h-12 text-green-500 opacity-20" />
                </div>
              </div>

              <div className="bg-white p-6 rounded-xl shadow-lg border-l-4 border-orange-600">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-600 text-sm font-semibold">Pending Complaints</p>
                    <p className="text-4xl font-bold text-orange-700 mt-1">{pendingComplaintsCount}</p>
                  </div>
                  <AlertCircle className="w-12 h-12 text-orange-500 opacity-20" />
                </div>
              </div>

              {/* Pending Visitors Card (Clickable) */}
              <div 
                  onClick={() => menuChangeHandler('visitors')} // Navigate to Visitor Approval tab
                  className="cursor-pointer bg-white p-6 rounded-xl shadow-lg border-l-4 border-purple-600 transform transition duration-300 hover:scale-[1.02]"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-600 text-sm font-semibold">Pending Visitors</p>
                    <p className="text-4xl font-bold text-purple-700 mt-1">{pendingVisitorsCount}</p>
                  </div>
                  <UserCheck className="w-12 h-12 text-purple-500 opacity-20" />
                </div>
              </div>
            </div>
          );
        
        case 'students':
          return renderWardenStudents();

        case 'rooms':
          return (
            <div className="bg-white p-8 rounded-xl shadow-lg">
              <h3 className="text-2xl font-bold text-blue-700 mb-6 border-b pb-4">Hostel Room Status</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {roomsData.map((room) => (
                  <div 
                    key={room.number} 
                    className={`p-5 rounded-xl shadow-md transition duration-300 hover:shadow-lg ${
                      room.status === 'Occupied' ? 'bg-red-50 border-red-400 border-2' : 
                      room.status === 'Partial' ? 'bg-yellow-50 border-yellow-400 border-2' : 
                      'bg-green-50 border-green-400 border-2'
                    }`}
                  >
                    <div className='flex justify-between items-start'>
                        <h4 className="text-3xl font-extrabold">{room.number}</h4>
                        <DoorOpen className='w-8 h-8 opacity-50' />
                    </div>
                    <p className="text-sm text-gray-600 mt-2">Block: {room.block} | Type: {room.type}</p>
                    <p className="text-lg font-semibold mt-1">Occupancy: {room.occupants}/{room.capacity}</p>
                    <span className={`mt-2 inline-block px-3 py-1 text-xs rounded-full font-bold ${
                      room.status === 'Occupied' ? 'bg-red-200 text-red-800' : 
                      room.status === 'Partial' ? 'bg-yellow-200 text-yellow-800' : 
                      'bg-green-200 text-green-800'
                    }`}>
                      {room.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        
        case 'complaints':
          return (
            <div className="bg-white p-8 rounded-xl shadow-lg">
              <h3 className="text-2xl font-bold text-blue-700 mb-6 border-b pb-4">All Complaints ({complaints.length})</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left rounded-lg overflow-hidden">
                  <thead className="bg-gray-100 text-gray-700">
                    <tr>
                      <th className="px-6 py-3 text-sm font-bold">ID</th>
                      <th className="px-6 py-3 text-sm font-bold">Student</th>
                      <th className="px-6 py-3 text-sm font-bold">Type</th>
                      <th className="px-6 py-3 text-sm font-bold">Room</th>
                      <th className="px-6 py-3 text-sm font-bold">Status</th>
                      <th className="px-6 py-3 text-sm font-bold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {complaints.length > 0 ? complaints.map((complaint) => (
                      <tr key={complaint.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 font-medium text-blue-600">{complaint.id.substring(0, 8)}...</td>
                        <td className="px-6 py-4">{complaint.studentName || 'N/A'}</td>
                        <td className="px-6 py-4">{complaint.type}</td>
                        <td className="px-6 py-4">{complaint.room || 'N/A'}</td>
                        <td className="px-6 py-4">
                          <span className={`px-4 py-1 rounded-full text-xs font-semibold ${
                            complaint.status === 'Resolved' ? 'bg-green-100 text-green-800' : 'bg-orange-100 text-orange-800'
                          }`}>
                            {complaint.status}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className='flex gap-2 items-center'>
                            {complaint.status === 'Pending' && (
                                <button 
                                    className="text-purple-600 hover:text-purple-800 transition bg-purple-50 p-2 rounded-full shadow-sm"
                                    onClick={() => handleDraftWardenResponse(complaint)}
                                    disabled={isAILoading}
                                    title="Draft AI Response"
                                >
                                    <List className="w-5 h-5" />
                                </button>
                            )}
                            {complaint.status === 'Pending' && (
                                <button 
                                    className="text-green-600 hover:text-green-800 transition bg-green-50 p-2 rounded-full shadow-sm"
                                    onClick={() => handleResolveComplaint(complaint.id)}
                                    title="Mark as Resolved"
                                >
                                    <Check className="w-5 h-5" />
                                </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )) : (
                        <tr><td colSpan="6" className="text-center py-6 text-gray-500">No complaints found.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        
        case 'visitors':
            return renderWardenVisitors(); // Visitor approval section

        case 'announcements':
          return (
            <div className="bg-white p-8 rounded-xl shadow-lg space-y-8">
              <div className='border-b pb-4'>
                <h3 className="text-2xl font-bold text-blue-700">Post New Announcement</h3>
                <p className='text-gray-500'>Broadcast messages to all resident students instantly.</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold mb-2 text-gray-700">Title</label>
                  <input 
                    type="text" 
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., Mandatory Mess Committee Meeting"
                    value={newAnnouncement.title}
                    onChange={(e) => setNewAnnouncement({...newAnnouncement, title: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-2 text-gray-700">Content</label>
                  <textarea 
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    rows="6"
                    placeholder="Write the detailed announcement here..."
                    value={newAnnouncement.content}
                    onChange={(e) => setNewAnnouncement({...newAnnouncement, content: e.target.value})}
                  />
                </div>
                <button 
                  onClick={handlePostAnnouncement}
                  className="w-full bg-green-600 text-white px-6 py-3 rounded-lg font-bold hover:bg-green-700 flex items-center justify-center gap-2 transition duration-150 shadow-md transform hover:scale-[1.01]"
                  disabled={!newAnnouncement.title.trim() || !newAnnouncement.content.trim()}
                >
                  <Megaphone className="w-5 h-5" />
                  Post Announcement
                </button>
              </div>
              
              <div className='border-t pt-6'>
                <h4 className='text-xl font-bold mb-4'>Recent Announcements</h4>
                <div className='space-y-3'>
                  {announcements.slice(0, 3).map(ann => (
                      <div key={ann.id} className='p-3 rounded-lg border-l-4 border-gray-300 bg-gray-50'>
                          <p className='font-semibold'>{ann.title}</p>
                          <p className='text-sm text-gray-600 truncate'>{ann.content}</p>
                          <p className='text-xs text-gray-400 mt-1'>Posted: {ann.date}</p>
                      </div>
                  ))}
                </div>
              </div>
            </div>
          );
        case 'reports':
          return (
            <div className="bg-white p-8 rounded-xl shadow-lg space-y-8">
              <h3 className="text-2xl font-bold text-blue-700 mb-6 border-b pb-4">Generate Hostel Reports</h3>

              <div className='grid grid-cols-1 md:grid-cols-3 gap-6'>
                {[{ icon: FileText, title: 'Attendance Report', description: 'Generate monthly student check-in summaries.', color: 'blue' },
                 { icon: DollarSign, title: 'Fee Payment Status', description: 'View pending and paid hostel fees by student.', color: 'green' },
                 { icon: List, title: 'Maintenance Summary', description: 'Detailed breakdown of resolved vs pending complaints.', color: 'orange' }]
                 .map((report, index) => (
                    <div key={index} className={`p-6 rounded-xl shadow-md border-t-4 border-${report.color}-500 bg-white hover:shadow-xl transition duration-300`}>
                        <report.icon className={`w-8 h-8 text-${report.color}-600 mb-3`} />
                        <h4 className="text-xl font-bold text-gray-800 mb-1">{report.title}</h4>
                        <p className="text-sm text-gray-600">{report.description}</p>
                        <button className={`mt-4 text-sm font-semibold text-${report.color}-600 flex items-center gap-1 hover:underline`}>
                            <Download className='w-4 h-4'/> Generate
                        </button>
                    </div>
                ))}
              </div>
              
              <div className="bg-gray-50 p-6 rounded-lg border">
                <h4 className="text-xl font-bold mb-3">Key Metric: Maintenance Resolution Rate</h4>
                <p className="text-4xl font-extrabold text-purple-600">85%</p>
                <p className='text-sm text-gray-600'>Percentage of complaints resolved in the last 30 days.</p>
              </div>
            </div>
          );
        
        default:
          return <div className="bg-white p-8 rounded-xl shadow-lg text-center text-gray-500">Content for {activeTab} is under development.</div>;
      }
    }
  };

  const menuChangeHandler = (id) => {
    setActiveTab(id);
    setSidebarOpen(false); // Close sidebar on mobile after selection
  }

  // --- MAIN APP RENDER ---
  if (!isLoggedIn) {
    return (
        <LoginPage 
            loginRole={loginRole} 
            setLoginRole={setLoginRole} 
            username={username} 
            setUsername={setUsername} 
            password={password} 
            setPassword={setPassword} 
            handleLogin={handleLogin} 
            loginError={loginError} 
        />
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 font-sans">
        <WardenDraftModal />
        {isNotificationOpen && <NotificationModal />}
        {isAddStudentModalOpen && <AddStudentModal />}
      <div className="flex flex-col h-screen">
        {/* Header/Top Bar */}
        <header className="bg-blue-700 text-white shadow-xl fixed w-full z-50">
          <div className="flex items-center justify-between px-4 sm:px-6 py-3">
            <div className="flex items-center gap-4">
              <button onClick={() => setSidebarOpen(!sidebarOpen)} className="lg:hidden p-2 rounded-lg hover:bg-blue-600 transition">
                {sidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Hostel Management</h1>
            </div>
            <div className="flex items-center gap-4">
              {/* Bell Button */}
              <button 
                  onClick={() => setIsNotificationOpen(true)}
                  className="relative p-2 rounded-full hover:bg-blue-600 transition"
              >
                <Bell className="w-6 h-6" />
                <span className="absolute -top-1 -right-1 bg-red-500 text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center border-2 border-blue-700">
                    {userRole === 'student' 
                        ? visitorsLog.filter(v => v.studentId === studentData.rollNo).filter(v => v.status === 'Pending').length + announcements.slice(0, 3).length
                        : visitorsLog.filter(v => v.status === 'Pending').length + complaints.filter(c => c.status === 'Pending').length + announcements.slice(0, 3).length}
                </span>
              </button>
              <div className="flex items-center gap-3">
                <div className="text-right hidden sm:block">
                  <p className="font-semibold text-sm">{userRole === 'student' ? studentData.name : wardenData.name}</p>
                  <p className="text-xs text-blue-300">{userRole === 'student' ? studentData.rollNo : 'Warden'}</p>
                </div>
                <div className="w-10 h-10 bg-blue-400 rounded-full flex items-center justify-center font-bold text-lg border-2 border-white">
                  {userRole === 'student' ? getInitials(studentData.name) : getInitials(wardenData.name)}
                </div>
              </div>
            </div>
          </div>
        </header>

        <div className="flex flex-1 overflow-hidden pt-[64px] lg:pt-[60px]">
          {/* Sidebar */}
          <div className={`${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 fixed lg:static inset-y-0 left-0 z-40 w-64 bg-white shadow-xl transition-transform duration-300 ease-in-out h-full overflow-y-auto`}>
            <nav className="p-4 space-y-2 mt-4">
              {/* Role Display */}
              <div className="mb-6 border-b pb-4 text-center">
                <p className="text-sm font-bold text-gray-700 capitalize">Logged in as: {userRole}</p>
                <p className='text-xs text-gray-400 mt-2'>User ID: <span className='font-mono text-[10px] break-all'>{userId}</span></p>
              </div>
              
              {/* Menu Items */}
              {menuItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => menuChangeHandler(item.id)}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${
                      activeTab === item.id
                        ? 'bg-blue-600 text-white shadow-lg'
                        : 'text-gray-700 hover:bg-gray-100'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="font-medium">{item.label}</span>
                  </button>
                );
              })}
              
              {/* Logout Button */}
              <button onClick={handleLogout} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-600 hover:bg-red-50 mt-8 transition border-t border-gray-100 pt-4">
                <LogOut className="w-5 h-5" />
                <span className="font-medium">Logout</span>
              </button>
            </nav>
          </div>

          {/* Main Content */}
          <main className="flex-1 overflow-y-auto p-4 sm:p-8">
            <div className="mb-6">
              <h2 className="text-3xl font-extrabold text-gray-900 capitalize">{activeTab.replace('-', ' ')}</h2>
              <p className="text-gray-500 mt-1 text-lg">
                {userRole === 'student' ? `Welcome back, ${studentData.name}` : 'Administrative Control Panel'}
              </p>
            </div>
            {renderContent()}
          </main>
        </div>
      </div>
    </div>
  );
};

export default HostelManagementSystem;
