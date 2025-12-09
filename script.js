// ============================================
// STUDENT REGISTRATION FORM FUNCTIONALITY
// ============================================

class StudentPortal {
    constructor() {
        this.students = [];
        this.loadStudents();
        this.currentStudentId = null;
        this.initializeEventListeners();
        // If Firebase is available, try to load latest students from Firestore
        // Track Firestore availability flag
        window.FIRESTORE_AVAILABLE = false;
        if (window.fbDB) {
            window.FIRESTORE_AVAILABLE = true;
            this.loadStudentsFromFirestore().catch(() => {
                // mark unavailable and show warning if connection fails
                window.FIRESTORE_AVAILABLE = false;
                this.showFirestoreWarning();
            });
        }
    }

    // Load students from localStorage
    loadStudents() {
        const stored = localStorage.getItem('students');
        this.students = stored ? JSON.parse(stored) : [];
    }

    // Save students to localStorage
    saveStudents() {
        localStorage.setItem('students', JSON.stringify(this.students));
        // If Firebase is configured, also upload to Firestore (best-effort)
        if (window.fbDB) {
            this.uploadStudentsToFirestore().catch(err => console.warn('Firestore save error', err));
        }
    }

    // Read file as data URL
    readFileAsDataURL(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    // Upload a profile image to Firebase Storage (if available). Returns a Promise that resolves to the URL (or dataURL if storage not available)
    uploadProfileImage(file, studentId) {
        return this.readFileAsDataURL(file).then(dataUrl => {
            if (window.fbStorage) {
                const storageRef = window.fbStorage.ref().child(`profiles/${studentId}`);
                return storageRef.putString(dataUrl, 'data_url')
                    .then(snapshot => snapshot.ref.getDownloadURL());
            }
            // Fallback: return data URL
            return dataUrl;
        });
    }

    // Load students from Firestore (one-time)
    loadStudentsFromFirestore() {
        if (!window.fbDB) {
            // Firestore not available — resolve immediately so callers can continue
            return Promise.resolve();
        }
        const collectionName = window.FIRESTORE_COLLECTION || 'students';
        return window.fbDB.collection(collectionName).get()
            .then(snapshot => {
                const docs = snapshot.docs.map(d => d.data());
                if (docs.length > 0) {
                    this.students = docs;
                    localStorage.setItem('students', JSON.stringify(this.students));
                    // If on admin dashboard, refresh view
                    if (window.location.pathname.split('/').pop() === 'admin-dashboard.html') {
                        this.displayStudents();
                        this.displayStatistics();
                    }
                }
                // Firestore responded — keep available flag true
                window.FIRESTORE_AVAILABLE = true;
            }).catch(err => {
                console.warn('Error loading students from Firestore:', err);
                window.FIRESTORE_AVAILABLE = false;
                this.showFirestoreWarning(err);
                // rethrow so caller can react if needed
                throw err;
            });
    }

    // Upload all students to Firestore (best-effort batch)
    uploadStudentsToFirestore() {
        if (!window.fbDB) {
            // Firestore not available — nothing to upload
            return Promise.resolve();
        }
        const batch = window.fbDB.batch();
        const collectionName = window.FIRESTORE_COLLECTION || 'students';
        const coll = window.fbDB.collection(collectionName);
        this.students.forEach(s => {
            const ref = coll.doc(s.id);
            batch.set(ref, s);
        });
        return batch.commit();
    }

    // Create a dismissible top-banner warning to show Firestore connectivity errors
    showFirestoreWarning(err) {
        // Avoid creating multiple banners
        if (document.getElementById('firestoreWarningBanner')) return;

        const message = err && err.message ? err.message : 'Cloud Firestore is not available. The app is running in offline/local mode.';

        const banner = document.createElement('div');
        banner.id = 'firestoreWarningBanner';
        banner.style.position = 'fixed';
        banner.style.top = '0';
        banner.style.left = '0';
        banner.style.right = '0';
        banner.style.zIndex = '9999';
        banner.style.padding = '12px 16px';
        banner.style.background = '#fff3cd';
        banner.style.color = '#856404';
        banner.style.borderBottom = '1px solid #ffeeba';
        banner.style.display = 'flex';
        banner.style.justifyContent = 'space-between';
        banner.style.alignItems = 'center';
        banner.style.gap = '12px';
        banner.style.fontFamily = 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif';

        const text = document.createElement('div');
        text.style.flex = '1';
        text.style.fontSize = '14px';
        text.textContent = 'Warning: Firestore not reachable — using localStorage fallback. ' + message;

        const btn = document.createElement('button');
        btn.textContent = 'Dismiss';
        btn.style.background = '#856404';
        btn.style.color = 'white';
        btn.style.border = 'none';
        btn.style.padding = '8px 12px';
        btn.style.borderRadius = '6px';
        btn.style.cursor = 'pointer';

        btn.addEventListener('click', () => {
            banner.remove();
        });

        banner.appendChild(text);
        banner.appendChild(btn);
        document.body.appendChild(banner);
    }

    // Generate unique student ID
    generateStudentId() {
        return 'STU-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9).toUpperCase();
    }

    // Format date
    formatDate(date) {
        return new Date(date).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    }

    // Initialize event listeners based on current page
    initializeEventListeners() {
        const currentPage = window.location.pathname.split('/').pop() || 'index.html';

        if (currentPage === 'index.html' || currentPage === '') {
            this.initializeRegistrationForm();
        } else if (currentPage === 'admin-login.html') {
            this.initializeAdminLogin();
        } else if (currentPage === 'admin-dashboard.html') {
            this.initializeDashboard();
        } else if (currentPage === 'student-profile.html') {
            this.initializeStudentProfile();
        }
    }

    // ============================================
    // REGISTRATION FORM FUNCTIONS
    // ============================================

    initializeRegistrationForm() {
        const form = document.getElementById('registrationForm');
        const uploadArea = document.getElementById('uploadArea');
        const profileInput = document.getElementById('profilePicture');
        const removeImageBtn = document.getElementById('removeImage');
        const newRegistrationBtn = document.getElementById('newRegistration');
        const courseSearch = document.getElementById('courseSearch');
        const coursesGrid = document.getElementById('coursesGrid');
        const otherDetails = document.getElementById('otherDetails');

        // File upload handling
        if (uploadArea) {
            uploadArea.addEventListener('click', () => profileInput.click());
            uploadArea.addEventListener('dragover', (e) => {
                e.preventDefault();
                uploadArea.style.borderColor = 'var(--primary-color)';
                uploadArea.style.background = 'linear-gradient(135deg, rgba(102, 126, 234, 0.05) 0%, rgba(118, 75, 162, 0.05) 100%)';
            });

            uploadArea.addEventListener('dragleave', () => {
                uploadArea.style.borderColor = 'var(--border-color)';
                uploadArea.style.background = 'var(--bg-light)';
            });

            uploadArea.addEventListener('drop', (e) => {
                e.preventDefault();
                uploadArea.style.borderColor = 'var(--border-color)';
                uploadArea.style.background = 'var(--bg-light)';
                const files = e.dataTransfer.files;
                if (files.length > 0) {
                    profileInput.files = files;
                    this.handleImagePreview(files[0]);
                }
            });
        }

        if (profileInput) {
            profileInput.addEventListener('change', (e) => {
                if (e.target.files.length > 0) {
                    this.handleImagePreview(e.target.files[0]);
                }
            });
        }

        if (removeImageBtn) {
            removeImageBtn.addEventListener('click', () => {
                document.getElementById('imagePreview').style.display = 'none';
                profileInput.value = '';
            });
        }

        if (form) {
            form.addEventListener('submit', (e) => this.handleRegistration(e));
        }

        if (newRegistrationBtn) {
            newRegistrationBtn.addEventListener('click', () => this.resetRegistrationForm());
        }

        // Filter courses as the user types
        if (courseSearch && coursesGrid) {
            courseSearch.addEventListener('input', (e) => {
                const q = e.target.value.trim().toLowerCase();
                coursesGrid.querySelectorAll('.course-item').forEach(item => {
                    const label = item.querySelector('label').textContent.toLowerCase();
                    item.style.display = label.includes(q) ? 'flex' : 'none';
                });
            });
        }

        // Show/hide other details input
        if (otherDetails) {
            document.querySelectorAll('input[name="courses"][value="Other Courses"]').forEach(cb => {
                cb.addEventListener('change', (e) => {
                    if (e.target.checked) document.getElementById('otherCourseDetails').style.display = 'block';
                    else document.getElementById('otherCourseDetails').style.display = 'none';
                });
            });
        }
    }

    handleImagePreview(file) {
        // Validate file size (5MB)
        if (file.size > 5 * 1024 * 1024) {
            document.getElementById('imageError').textContent = 'File size must be less than 5MB';
            return;
        }

        // Validate file type
        if (!file.type.startsWith('image/')) {
            document.getElementById('imageError').textContent = 'Please select a valid image file';
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            document.getElementById('previewImg').src = e.target.result;
            document.getElementById('imagePreview').style.display = 'flex';
            document.getElementById('imageError').textContent = '';
        };
        reader.readAsDataURL(file);
    }

    validateRegistrationForm() {
        let isValid = true;

        // Clear previous errors
        document.getElementById('nameError').textContent = '';
        document.getElementById('emailError').textContent = '';
        document.getElementById('departmentError').textContent = '';
        document.getElementById('coursesError').textContent = '';
        document.getElementById('imageError').textContent = '';

        const fullName = document.getElementById('fullName').value.trim();
        const email = document.getElementById('email').value.trim();
        const department = document.getElementById('department').value;
        const courses = Array.from(document.querySelectorAll('input[name="courses"]:checked'));

        // Validate name
        if (fullName.length < 3) {
            document.getElementById('nameError').textContent = 'Name must be at least 3 characters';
            isValid = false;
        }

        // Validate email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            document.getElementById('emailError').textContent = 'Please enter a valid email';
            isValid = false;
        }

        // Check if email already exists
        if (this.students.some(s => s.email.toLowerCase() === email.toLowerCase())) {
            document.getElementById('emailError').textContent = 'This email is already registered';
            isValid = false;
        }

        // Validate department
        if (!department) {
            document.getElementById('departmentError').textContent = 'Please select a department';
            isValid = false;
        }

        // Validate courses (2-10 courses)
        if (courses.length < 2) {
            document.getElementById('coursesError').textContent = 'Select at least 2 courses';
            isValid = false;
        } else if (courses.length > 10) {
            document.getElementById('coursesError').textContent = 'Select maximum 10 courses';
            isValid = false;
        }

        return isValid;
    }

    handleRegistration(e) {
        e.preventDefault();

        if (!this.validateRegistrationForm()) {
            return;
        }

        const fullName = document.getElementById('fullName').value.trim();
        const email = document.getElementById('email').value.trim();
        const department = document.getElementById('department').value;
        const rawCourses = Array.from(document.querySelectorAll('input[name="courses"]:checked'))
            .map(c => c.value);
        // If Other is selected, include details if provided
        const otherDetails = document.getElementById('otherDetails') ? document.getElementById('otherDetails').value.trim() : '';
        const courses = rawCourses.map(c => c === 'Other Courses' && otherDetails ? `Other: ${otherDetails}` : c);
        const profileInput = document.getElementById('profilePicture');

        const newStudent = {
            id: this.generateStudentId(),
            name: fullName,
            email: email,
            department: department,
            courses: courses,
            registrationDate: new Date().toISOString(),
            profileImage: document.getElementById('previewImg').src || null
        };

        this.students.push(newStudent);
        this.saveStudents();

        // If there's an uploaded file and Firebase Storage is available, upload it and update the student record
        try {
            const file = profileInput.files && profileInput.files[0];
            if (file) {
                this.uploadProfileImage(file, newStudent.id)
                    .then(url => {
                        newStudent.profileImage = url;
                        this.saveStudents();
                        // ensure preview uses the hosted URL
                        document.getElementById('previewImg').src = url;
                        document.getElementById('imagePreview').style.display = 'flex';
                        document.getElementById('imageError').textContent = '';
                        document.getElementById('successText').textContent = `Welcome ${fullName}! Your registration ID is ${newStudent.id}`;
                    })
                    .catch(err => console.warn('Image upload failed:', err));
            }
        } catch (err) {
            console.warn('Profile upload handling error', err);
        }

        // Show success message
        document.getElementById('registrationForm').style.display = 'none';
        document.getElementById('successMessage').style.display = 'flex';
        document.getElementById('successText').textContent = 
            `Welcome ${fullName}! Your registration ID is ${newStudent.id}`;
    }

    resetRegistrationForm() {
        document.getElementById('registrationForm').reset();
        document.getElementById('imagePreview').style.display = 'none';
        document.getElementById('previewImg').src = '';
        document.getElementById('profilePicture').value = '';
        document.getElementById('registrationForm').style.display = 'block';
        document.getElementById('successMessage').style.display = 'none';

        // Clear all error messages
        document.querySelectorAll('.error-message').forEach(el => el.textContent = '');
    }

    // ============================================
    // ADMIN LOGIN FUNCTIONS
    // ============================================

    initializeAdminLogin() {
        const form = document.getElementById('adminLoginForm');
        const togglePasswordBtn = document.getElementById('togglePassword');
        const passwordInput = document.getElementById('adminPassword');

        if (togglePasswordBtn) {
            togglePasswordBtn.addEventListener('click', () => {
                const type = passwordInput.type === 'password' ? 'text' : 'password';
                passwordInput.type = type;
            });
        }

        if (form) {
            form.addEventListener('submit', (e) => this.handleAdminLogin(e));
        }
    }

    handleAdminLogin(e) {
        e.preventDefault();

        const username = document.getElementById('adminUsername').value.trim();
        const password = document.getElementById('adminPassword').value;

        document.getElementById('usernameError').textContent = '';
        document.getElementById('passwordError').textContent = '';

        // Simple demo authentication (username: admin, password: admin123)
        if (username === 'admin' && password === 'admin123') {
            localStorage.setItem('adminLoggedIn', 'true');
            localStorage.setItem('adminName', 'Administrator');
            window.location.href = 'admin-dashboard.html';
        } else {
            if (username !== 'admin') {
                document.getElementById('usernameError').textContent = 'Invalid username';
            }
            if (password !== 'admin123') {
                document.getElementById('passwordError').textContent = 'Invalid password';
            }
        }
    }

    // ============================================
    // ADMIN DASHBOARD FUNCTIONS
    // ============================================

    initializeDashboard() {
        // Check if admin is logged in
        if (!localStorage.getItem('adminLoggedIn')) {
            window.location.href = 'admin-login.html';
            return;
        }

        const adminWelcome = document.getElementById('adminWelcome');
        if (adminWelcome) {
            adminWelcome.textContent = 'Welcome, ' + (localStorage.getItem('adminName') || 'Admin');
        }

        // Logout button
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.handleLogout());
        }

        // Sidebar menu
        const menuItems = document.querySelectorAll('.menu-item');
        menuItems.forEach(item => {
            item.addEventListener('click', () => this.switchView(item.dataset.view));
        });

        // Filter and export
        const departmentFilter = document.getElementById('departmentFilter');
        if (departmentFilter) {
            departmentFilter.addEventListener('change', () => this.displayStudents());
        }

        const exportBtn = document.getElementById('exportBtn');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => this.exportStudentData());
        }

        // Search
        const searchBtn = document.getElementById('searchBtn');
        if (searchBtn) {
            searchBtn.addEventListener('click', () => this.performSearch());
        }

        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') this.performSearch();
            });
        }

        // Modal
        const closeModal = document.getElementById('closeModal');
        const closeModalBtn = document.getElementById('closeModalBtn');
        const modalOverlay = document.getElementById('modalOverlay');

        if (closeModal) closeModal.addEventListener('click', () => this.closeModal());
        if (closeModalBtn) closeModalBtn.addEventListener('click', () => this.closeModal());
        if (modalOverlay) modalOverlay.addEventListener('click', () => this.closeModal());

        // Initialize default view
        this.switchView('all-students');
    }

    switchView(viewName) {
        // Hide all views
        document.querySelectorAll('.view-section').forEach(view => {
            view.style.display = 'none';
        });

        // Remove active class from menu items
        document.querySelectorAll('.menu-item').forEach(item => {
            item.classList.remove('active');
        });

        // Show selected view
        const viewElement = document.getElementById(viewName + '-view');
        if (viewElement) {
            viewElement.style.display = 'block';
        }

        // Add active class to clicked menu item
        document.querySelector(`[data-view="${viewName}"]`).classList.add('active');

        // Load data for specific view
        if (viewName === 'all-students') {
            this.displayStudents();
        } else if (viewName === 'statistics') {
            this.displayStatistics();
        } else if (viewName === 'search') {
            document.getElementById('searchInput').focus();
        }
    }

    displayStudents() {
        const departmentFilter = document.getElementById('departmentFilter').value;
        const container = document.getElementById('studentsContainer');

        let filteredStudents = this.students;

        if (departmentFilter) {
            filteredStudents = this.students.filter(s => s.department === departmentFilter);
        }

        if (filteredStudents.length === 0) {
            container.innerHTML = '<p class="empty-state">No students found</p>';
            return;
        }

        container.innerHTML = filteredStudents.map(student => `
            <div class="student-card" onclick="portal.openStudentModal('${student.id}')">
                <div class="student-card-header">
                    ${student.profileImage ? 
                        `<img src="${student.profileImage}" alt="${student.name}" class="student-card-image">` :
                        `<div class="student-card-image" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 2rem;">${student.name.charAt(0)}</div>`
                    }
                    <div class="student-card-name">${student.name}</div>
                    <div class="student-card-id">${student.id}</div>
                </div>
                <div class="student-card-body">
                    <div class="card-detail">
                        <span class="card-detail-label">Email</span>
                        <span class="card-detail-value">${student.email}</span>
                    </div>
                    <div class="card-detail">
                        <span class="card-detail-label">Department</span>
                        <span class="card-detail-value">${student.department}</span>
                    </div>
                    <div class="card-detail">
                        <span class="card-detail-label">Registered</span>
                        <span class="card-detail-value">${this.formatDate(student.registrationDate)}</span>
                    </div>
                    <div class="card-courses">
                        <span class="card-courses-label">Courses (${student.courses.length})</span>
                        ${student.courses.map(course => `<span class="course-tag">${course}</span>`).join('')}
                    </div>
                </div>
            </div>
        `).join('');
    }

    displayStatistics() {
        if (this.students.length === 0) {
            return;
        }

        // Total students
        document.getElementById('totalStudents').textContent = this.students.length;

        // Average courses
        const avgCourses = (this.students.reduce((sum, s) => sum + s.courses.length, 0) / this.students.length).toFixed(1);
        document.getElementById('avgCourses').textContent = avgCourses;

        // Unique departments
        const departments = [...new Set(this.students.map(s => s.department))];
        document.getElementById('departmentCount').textContent = departments.length;

        // Most popular course
        const courseCount = {};
        this.students.forEach(s => {
            s.courses.forEach(course => {
                courseCount[course] = (courseCount[course] || 0) + 1;
            });
        });
        const popularCourse = Object.entries(courseCount).sort((a, b) => b[1] - a[1])[0];
        document.getElementById('popularCourse').textContent = popularCourse ? popularCourse[0] : '-';

        // Department distribution
        const deptDistribution = {};
        this.students.forEach(s => {
            deptDistribution[s.department] = (deptDistribution[s.department] || 0) + 1;
        });

        const deptChart = document.getElementById('departmentChart');
        deptChart.innerHTML = Object.entries(deptDistribution)
            .sort((a, b) => b[1] - a[1])
            .map(([dept, count]) => `
                <div class="list-item">
                    <span class="list-item-name">${dept}</span>
                    <span class="list-item-count">${count} students</span>
                </div>
            `).join('');

        // Course enrollment
        const courseChart = document.getElementById('courseChart');
        courseChart.innerHTML = Object.entries(courseCount)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([course, count]) => `
                <div class="list-item">
                    <span class="list-item-name">${course}</span>
                    <span class="list-item-count">${count} enrolled</span>
                </div>
            `).join('');
    }

    performSearch() {
        const query = document.getElementById('searchInput').value.toLowerCase();

        if (!query) {
            document.getElementById('searchResults').innerHTML = '';
            return;
        }

        const results = this.students.filter(s =>
            s.name.toLowerCase().includes(query) ||
            s.email.toLowerCase().includes(query) ||
            s.id.toLowerCase().includes(query)
        );

        const resultsContainer = document.getElementById('searchResults');

        if (results.length === 0) {
            resultsContainer.innerHTML = '<p class="empty-state">No students found matching your search</p>';
            return;
        }

        resultsContainer.innerHTML = results.map(student => `
            <div class="student-card" onclick="portal.openStudentModal('${student.id}')">
                <div class="student-card-header">
                    ${student.profileImage ? 
                        `<img src="${student.profileImage}" alt="${student.name}" class="student-card-image">` :
                        `<div class="student-card-image" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 2rem;">${student.name.charAt(0)}</div>`
                    }
                    <div class="student-card-name">${student.name}</div>
                    <div class="student-card-id">${student.id}</div>
                </div>
                <div class="student-card-body">
                    <div class="card-detail">
                        <span class="card-detail-label">Email</span>
                        <span class="card-detail-value">${student.email}</span>
                    </div>
                    <div class="card-detail">
                        <span class="card-detail-label">Department</span>
                        <span class="card-detail-value">${student.department}</span>
                    </div>
                    <div class="card-courses">
                        <span class="card-courses-label">Courses (${student.courses.length})</span>
                        ${student.courses.map(course => `<span class="course-tag">${course}</span>`).join('')}
                    </div>
                </div>
            </div>
        `).join('');
    }

    openStudentModal(studentId) {
        const student = this.students.find(s => s.id === studentId);

        if (!student) return;

        this.currentStudentId = studentId;

        document.getElementById('modalName').textContent = student.name;
        document.getElementById('modalEmail').textContent = student.email;
        document.getElementById('modalStudentId').textContent = student.id;
        document.getElementById('modalEmailDetail').textContent = student.email;
        document.getElementById('modalDepartment').textContent = student.department;
        document.getElementById('modalRegDate').textContent = this.formatDate(student.registrationDate);

        if (student.profileImage) {
            document.getElementById('modalProfileImg').src = student.profileImage;
            document.getElementById('modalProfileImg').style.display = 'block';
        } else {
            document.getElementById('modalProfileImg').style.display = 'none';
        }

        const coursesContainer = document.getElementById('modalCourses');
        coursesContainer.innerHTML = student.courses
            .map(course => `<span class="course-tag">${course}</span>`)
            .join('');

        document.getElementById('studentModal').style.display = 'block';
        document.getElementById('modalOverlay').style.display = 'block';

        // Delete button
        const deleteBtn = document.getElementById('deleteStudentBtn');
        deleteBtn.onclick = () => this.deleteStudent(studentId);
    }

    closeModal() {
        document.getElementById('studentModal').style.display = 'none';
        document.getElementById('modalOverlay').style.display = 'none';
        this.currentStudentId = null;
    }

    deleteStudent(studentId) {
        if (confirm('Are you sure you want to delete this student? This action cannot be undone.')) {
            this.students = this.students.filter(s => s.id !== studentId);
            this.saveStudents();
            this.closeModal();
            this.displayStudents();
        }
    }

    exportStudentData() {
        if (this.students.length === 0) {
            alert('No students to export');
            return;
        }

        const csv = [
            ['Student ID', 'Name', 'Email', 'Department', 'Courses', 'Registration Date'],
            ...this.students.map(s => [
                s.id,
                s.name,
                s.email,
                s.department,
                s.courses.join('; '),
                this.formatDate(s.registrationDate)
            ])
        ].map(row => row.map(cell => `"${cell}"`).join(','))
            .join('\n');

        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `students_${new Date().getTime()}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
    }

    handleLogout() {
        if (confirm('Are you sure you want to logout?')) {
            localStorage.removeItem('adminLoggedIn');
            localStorage.removeItem('adminName');
            window.location.href = 'admin-login.html';
        }
    }

    // ============================================
    // STUDENT PROFILE FUNCTIONS
    // ============================================

    initializeStudentProfile() {
        const accessForm = document.getElementById('profileAccessForm');
        const backBtn = document.getElementById('backToLogin');
        const editForm = document.getElementById('profileEditForm');
        const changePictureBtn = document.getElementById('changePictureBtn');
        const newProfilePicture = document.getElementById('newProfilePicture');
        const cancelEditBtn = document.getElementById('cancelEditBtn');
        const logoutBtn = document.getElementById('logoutProfileBtn');
        const closeUpdateSuccess = document.getElementById('closeUpdateSuccess');

        if (accessForm) {
            accessForm.addEventListener('submit', (e) => this.handleProfileAccess(e));
        }

        if (backBtn) {
            backBtn.addEventListener('click', () => this.logoutFromProfile());
        }

        if (editForm) {
            editForm.addEventListener('submit', (e) => this.handleProfileUpdate(e));
        }

        if (changePictureBtn) {
            changePictureBtn.addEventListener('click', () => newProfilePicture.click());
        }

        if (newProfilePicture) {
            newProfilePicture.addEventListener('change', (e) => this.handleProfilePictureChange(e));
        }

        if (cancelEditBtn) {
            cancelEditBtn.addEventListener('click', () => this.cancelProfileEdit());
        }

        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.logoutFromProfile());
        }

        if (closeUpdateSuccess) {
            closeUpdateSuccess.addEventListener('click', () => this.closeUpdateSuccess());
        }
    }

    handleProfileAccess(e) {
        e.preventDefault();

        const accessInput = document.getElementById('accessInput').value.trim();
        document.getElementById('accessError').textContent = '';

        // Find student by ID or email
        const student = this.students.find(s =>
            s.id.toLowerCase() === accessInput.toLowerCase() ||
            s.email.toLowerCase() === accessInput.toLowerCase()
        );

        if (!student) {
            document.getElementById('accessError').textContent = 'Student ID or Email not found';
            return;
        }

        // Store current student in session
        sessionStorage.setItem('currentStudentId', student.id);

        // Show profile view
        this.displayStudentProfile(student);
    }

    displayStudentProfile(student) {
        // Hide login section, show profile section
        document.getElementById('profileLoginSection').style.display = 'none';
        document.getElementById('profileViewSection').style.display = 'block';

        // Display student information
        document.getElementById('infoStudentId').textContent = student.id;
        document.getElementById('infoName').textContent = student.name;
        document.getElementById('infoEmail').textContent = student.email;
        document.getElementById('infoDepartment').textContent = student.department;
        document.getElementById('infoRegDate').textContent = this.formatDate(student.registrationDate);

        // Display profile image or initials
        if (student.profileImage) {
            document.getElementById('profileImg').src = student.profileImage;
            document.getElementById('profileImg').classList.add('show');
            document.getElementById('profileInitials').classList.add('hide');
        } else {
            document.getElementById('profileInitials').textContent = student.name.charAt(0).toUpperCase();
            document.getElementById('profileInitials').classList.remove('hide');
            document.getElementById('profileImg').classList.remove('show');
        }

        // Display courses
        const coursesList = document.getElementById('profileCoursesList');
        coursesList.innerHTML = student.courses
            .map(course => `<span class="course-tag">${course}</span>`)
            .join('');

        // Populate edit form
        document.getElementById('editName').value = student.name;
        document.getElementById('editEmail').value = student.email;
        document.getElementById('editDepartment').value = student.department;

        // Check appropriate course checkboxes
        document.querySelectorAll('input[name="editCourses"]').forEach(checkbox => {
            checkbox.checked = student.courses.includes(checkbox.value);
        });

        // Store current student ID for updates
        this.currentStudentId = student.id;
    }

    handleProfilePictureChange(e) {
        if (e.target.files.length === 0) return;

        const file = e.target.files[0];

        // Validate file size (5MB)
        if (file.size > 5 * 1024 * 1024) {
            alert('File size must be less than 5MB');
            return;
        }

        // Validate file type
        if (!file.type.startsWith('image/')) {
            alert('Please select a valid image file');
            return;
        }

        // Upload the image (will return a hosted URL when using Firebase Storage, otherwise a data URL)
        this.uploadProfileImage(file, this.currentStudentId)
            .then(url => {
                const student = this.students.find(s => s.id === this.currentStudentId);
                if (student) {
                    student.profileImage = url;
                    this.saveStudents();

                    // Update display
                    document.getElementById('profileImg').src = url;
                    document.getElementById('profileImg').classList.add('show');
                    document.getElementById('profileInitials').classList.add('hide');

                    alert('Profile picture updated successfully!');
                }
            })
            .catch(err => {
                console.warn('Profile picture upload failed:', err);
                alert('Failed to upload profile picture. Please try again.');
            });
    }

    handleProfileUpdate(e) {
        e.preventDefault();

        const name = document.getElementById('editName').value.trim();
        const email = document.getElementById('editEmail').value.trim();
        const department = document.getElementById('editDepartment').value;
        const courses = Array.from(document.querySelectorAll('input[name="editCourses"]:checked'))
            .map(c => c.value);

        // Clear error messages
        document.getElementById('nameEditError').textContent = '';
        document.getElementById('emailEditError').textContent = '';
        document.getElementById('departmentEditError').textContent = '';
        document.getElementById('coursesEditError').textContent = '';

        let isValid = true;

        // Validate name
        if (name.length < 3) {
            document.getElementById('nameEditError').textContent = 'Name must be at least 3 characters';
            isValid = false;
        }

        // Validate email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            document.getElementById('emailEditError').textContent = 'Please enter a valid email';
            isValid = false;
        }

        // Check if new email already exists (excluding current student)
        const student = this.students.find(s => s.id === this.currentStudentId);
        if (student.email !== email && this.students.some(s => s.email.toLowerCase() === email.toLowerCase())) {
            document.getElementById('emailEditError').textContent = 'This email is already registered';
            isValid = false;
        }

        // Validate department
        if (!department) {
            document.getElementById('departmentEditError').textContent = 'Please select a department';
            isValid = false;
        }

        // Validate courses (2-10)
        if (courses.length < 2) {
            document.getElementById('coursesEditError').textContent = 'Select at least 2 courses';
            isValid = false;
        } else if (courses.length > 10) {
            document.getElementById('coursesEditError').textContent = 'Select maximum 10 courses';
            isValid = false;
        }

        if (!isValid) return;

        // If Other selected, include free-text
        const editOtherDetailsEl = document.getElementById('editOtherDetails');
        const editOtherDetails = editOtherDetailsEl ? editOtherDetailsEl.value.trim() : '';
        const processedCourses = courses.map(c => c === 'Other Courses' && editOtherDetails ? `Other: ${editOtherDetails}` : c);

        // Update student
        if (student) {
            student.name = name;
            student.email = email;
            student.department = department;
            student.courses = processedCourses;
            this.saveStudents();

            // Update display
            this.displayStudentProfile(student);

            // Show success message
            document.getElementById('updateSuccessMessage').style.display = 'flex';
            document.getElementById('updateOverlay').style.display = 'block';
        }
    }

    cancelProfileEdit() {
        const student = this.students.find(s => s.id === this.currentStudentId);
        if (student) {
            this.displayStudentProfile(student);
        }
    }

    closeUpdateSuccess() {
        document.getElementById('updateSuccessMessage').style.display = 'none';
        document.getElementById('updateOverlay').style.display = 'none';
    }

    logoutFromProfile() {
        sessionStorage.removeItem('currentStudentId');
        document.getElementById('profileLoginSection').style.display = 'block';
        document.getElementById('profileViewSection').style.display = 'none';
        document.getElementById('profileAccessForm').reset();
        document.getElementById('accessError').textContent = '';
        document.getElementById('profileAccessForm').focus();
    }
}

// Initialize portal when DOM is ready
let portal;
document.addEventListener('DOMContentLoaded', () => {
    portal = new StudentPortal();
});
