class AttendanceSystem {
    constructor() {
        this.attendanceData = JSON.parse(localStorage.getItem('attendanceData')) || {};
        this.currentClass = null;
        this.video = null;
        this.canvas = null;
        this.context = null;
        this.scanning = false;

        // Student database
        this.studentDatabase = {
            '1234': 'Mayur',
            '1243': 'Pratik',
            '1122': 'Aadi'
        };

        this.initializeElements();
        this.bindEvents();
        this.setCurrentDate();
    }

    initializeElements() {
        // Interface switching
        this.teacherBtn = document.getElementById('teacherBtn');
        this.studentBtn = document.getElementById('studentBtn');
        this.teacherInterface = document.getElementById('teacherInterface');
        this.studentInterface = document.getElementById('studentInterface');

        // Teacher elements
        this.classNameInput = document.getElementById('className');
        this.classDateInput = document.getElementById('classDate');
        this.classTimeInput = document.getElementById('classTime');
        this.generateQRBtn = document.getElementById('generateQRBtn');
        this.qrCodeContainer = document.getElementById('qrCodeContainer');
        this.qrCode = document.getElementById('qrCode');
        this.qrInfo = document.getElementById('qrInfo');
        this.attendanceList = document.getElementById('attendanceList');
        this.attendanceTable = document.getElementById('attendanceTable');

        // Student elements
        this.studentNameInput = document.getElementById('studentName');
        this.studentIdInput = document.getElementById('studentId');
        this.startScanBtn = document.getElementById('startScanBtn');
        this.qrImageInput = document.getElementById('qrImageInput');
        this.video = document.getElementById('video');
        this.canvas = document.getElementById('canvas');
        this.scanResult = document.getElementById('scanResult');
        this.scanMessage = document.getElementById('scanMessage');

        this.context = this.canvas.getContext('2d');
    }

    bindEvents() {
        this.teacherBtn.addEventListener('click', () => this.switchInterface('teacher'));
        this.studentBtn.addEventListener('click', () => this.switchInterface('student'));
        this.generateQRBtn.addEventListener('click', () => this.generateQRCode());
        this.startScanBtn.addEventListener('click', () => this.startScanning());
        this.qrImageInput.addEventListener('change', (e) => this.handleImageUpload(e));

        // Update dashboard when student ID changes
        this.studentIdInput.addEventListener('input', () => this.updateStudentDashboard());
    }

    setCurrentDate() {
        const today = new Date();
        const dateString = today.toISOString().split('T')[0];
        const timeString = today.toTimeString().split(' ')[0].substring(0, 5);
        this.classDateInput.value = dateString;
        this.classTimeInput.value = timeString;
    }

    switchInterface(type) {
        if (type === 'teacher') {
            this.teacherBtn.classList.add('active');
            this.studentBtn.classList.remove('active');
            this.teacherInterface.classList.add('active');
            this.studentInterface.classList.remove('active');
            this.stopScanning();
        } else {
            this.studentBtn.classList.add('active');
            this.teacherBtn.classList.remove('active');
            this.studentInterface.classList.add('active');
            this.teacherInterface.classList.remove('active');
            this.updateStudentDashboard();
        }
    }

    generateQRCode() {
        const className = this.classNameInput.value.trim();
        const classDate = this.classDateInput.value;
        const classTime = this.classTimeInput.value;

        if (!className || !classDate || !classTime) {
            alert('Please fill in all fields');
            return;
        }

        this.currentClass = {
            name: className,
            date: classDate,
            time: classTime,
            id: Date.now().toString()
        };

        const qrData = JSON.stringify(this.currentClass);

        // Clear previous QR code
        this.qrCode.innerHTML = '';

        // Generate QR code using QR Server API
        try {
            // Create QR code image using a reliable online QR code API
            const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=256x256&data=${encodeURIComponent(qrData)}`;

            // Create image element
            const img = document.createElement('img');
            img.src = qrCodeUrl;
            img.alt = 'QR Code';
            img.style.border = '2px solid #333';
            img.style.borderRadius = '8px';
            img.style.maxWidth = '256px';
            img.style.height = 'auto';
            img.style.display = 'block';
            img.style.margin = '0 auto';

            // Add loading state
            img.onload = () => {
                console.log('QR Code loaded successfully');
            };

            img.onerror = () => {
                console.error('Failed to load QR code');
                this.qrCode.innerHTML = '<div style="padding: 20px; text-align: center; border: 2px dashed #ccc;">Failed to generate QR code. Please try again.</div>';
                return;
            };

            this.qrCode.appendChild(img);
            this.qrInfo.textContent = `QR Code for ${className} on ${classDate} at ${classTime}`;
            this.qrCodeContainer.classList.add('show');

            // Initialize attendance for this class
            if (!this.attendanceData[this.currentClass.id]) {
                this.attendanceData[this.currentClass.id] = {
                    classInfo: this.currentClass,
                    students: []
                };
                this.saveAttendanceData();
            }

            this.updateAttendanceDisplay();

        } catch (error) {
            console.error('Error generating QR code:', error);
            alert('Error generating QR code. Please try again.');
        }
    }

    updateAttendanceDisplay() {
        if (!this.currentClass || !this.attendanceData[this.currentClass.id]) {
            return;
        }

        const students = this.attendanceData[this.currentClass.id].students;

        if (students.length === 0) {
            this.attendanceTable.innerHTML = '<p>No students have marked attendance yet.</p>';
        } else {
            let tableHTML = `
                <table class="attendance-table">
                    <thead>
                        <tr>
                            <th>Student Name</th>
                            <th>Student ID</th>
                            <th>Time Marked</th>
                        </tr>
                    </thead>
                    <tbody>
            `;

            students.forEach(student => {
                tableHTML += `
                    <tr>
                        <td>${student.name}</td>
                        <td>${student.id}</td>
                        <td>${new Date(student.timestamp).toLocaleTimeString()}</td>
                    </tr>
                `;
            });

            tableHTML += '</tbody></table>';
            this.attendanceTable.innerHTML = tableHTML;
        }

        this.attendanceList.classList.add('show');

        // Add export button for current class
        if (!document.getElementById('exportCurrentClass')) {
            const exportBtn = document.createElement('button');
            exportBtn.id = 'exportCurrentClass';
            exportBtn.className = 'btn secondary';
            exportBtn.textContent = 'Export Class Attendance';
            exportBtn.onclick = () => this.exportAttendanceCSV(this.currentClass.id);
            this.attendanceList.appendChild(exportBtn);
        }
    }

    async startScanning() {
        const studentName = this.studentNameInput.value.trim();
        const studentId = this.studentIdInput.value.trim();

        if (!studentName || !studentId) {
            alert('Please enter your name and student ID');
            return;
        }

        // Validate student credentials
        const validation = this.validateStudent(studentName, studentId);
        if (!validation.valid) {
            alert(validation.message);
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ 
                video: { facingMode: 'environment' } 
            });

            this.video.srcObject = stream;
            this.video.style.display = 'block';
            this.startScanBtn.textContent = 'Stop Scanning';
            this.startScanBtn.onclick = () => this.stopScanning();

            this.scanning = true;
            this.scanQRCode();

        } catch (error) {
            console.error('Error accessing camera:', error);
            alert('Unable to access camera. Please ensure you have given camera permissions.');
        }
    }

    stopScanning() {
        this.scanning = false;

        if (this.video.srcObject) {
            this.video.srcObject.getTracks().forEach(track => track.stop());
            this.video.srcObject = null;
        }

        this.video.style.display = 'none';
        this.startScanBtn.textContent = 'Start QR Scanner';
        this.startScanBtn.onclick = () => this.startScanning();
    }

    scanQRCode() {
        if (!this.scanning) return;

        if (this.video.readyState === this.video.HAVE_ENOUGH_DATA) {
            this.canvas.height = this.video.videoHeight;
            this.canvas.width = this.video.videoWidth;
            this.context.drawImage(this.video, 0, 0, this.canvas.width, this.canvas.height);

            const imageData = this.context.getImageData(0, 0, this.canvas.width, this.canvas.height);
            const code = jsQR(imageData.data, imageData.width, imageData.height);

            if (code) {
                this.handleQRCodeDetected(code.data);
                return;
            }
        }

        requestAnimationFrame(() => this.scanQRCode());
    }

    handleQRCodeDetected(qrData) {
        try {
            const classInfo = JSON.parse(qrData);
            const studentName = this.studentNameInput.value.trim();
            const studentId = this.studentIdInput.value.trim();

            // Check if this is a valid class QR code
            if (!classInfo.name || !classInfo.date || !classInfo.time || !classInfo.id) {
                throw new Error('Invalid QR code format');
            }

            // Validate student credentials again before marking attendance
            const validation = this.validateStudent(studentName, studentId);
            if (!validation.valid) {
                this.showScanResult(validation.message, 'error');
                return;
            }

            // Initialize attendance data for this class if it doesn't exist
            if (!this.attendanceData[classInfo.id]) {
                this.attendanceData[classInfo.id] = {
                    classInfo: classInfo,
                    students: []
                };
            }

            // Check if student already marked attendance
            const existingStudent = this.attendanceData[classInfo.id].students.find(
                student => student.id === studentId
            );

            if (existingStudent) {
                this.showScanResult('You have already marked attendance for this class!', 'error');
            } else {
                // Get location for attendance verification
                this.getCurrentLocation().then(location => {
                    // Mark attendance with location
                    this.attendanceData[classInfo.id].students.push({
                        name: studentName,
                        id: studentId,
                        timestamp: Date.now(),
                        location: location,
                        userAgent: navigator.userAgent.substring(0, 100) // Device info
                    });

                    this.saveAttendanceData();
                    this.showScanResult(
                        `Attendance marked successfully for ${classInfo.name}!`, 
                        'success'
                    );
                }).catch(() => {
                    // Mark attendance without location if permission denied
                    this.attendanceData[classInfo.id].students.push({
                        name: studentName,
                        id: studentId,
                        timestamp: Date.now(),
                        location: null,
                        userAgent: navigator.userAgent.substring(0, 100)
                    });

                    this.saveAttendanceData();
                    this.showScanResult(
                        `Attendance marked successfully for ${classInfo.name}!`, 
                        'success'
                    );
                });
            }

            this.stopScanning();

        } catch (error) {
            console.error('Error processing QR code:', error);
            this.showScanResult('Invalid QR code. Please scan a valid class QR code.', 'error');
        }
    }

    showScanResult(message, type) {
        this.scanMessage.textContent = message;
        this.scanResult.className = `result-section show ${type}`;

        // Hide after 5 seconds
        setTimeout(() => {
            this.scanResult.classList.remove('show');
        }, 5000);
    }

    saveAttendanceData() {
        localStorage.setItem('attendanceData', JSON.stringify(this.attendanceData));
    }

    validateStudent(studentName, studentId) {
        // Check if student ID exists in database
        if (!this.studentDatabase[studentId]) {
            return {
                valid: false,
                message: 'Student ID not found in database. Please contact your teacher.'
            };
        }

        // Check if name matches the ID
        const registeredName = this.studentDatabase[studentId];
        if (registeredName.toLowerCase() !== studentName.toLowerCase()) {
            return {
                valid: false,
                message: `Name mismatch. Expected "${registeredName}" for ID ${studentId}.`
            };
        }

        return {
            valid: true,
            message: 'Student validated successfully.'
        };
    }

    handleImageUpload(event) {
        const file = event.target.files[0];
        if (!file) return;

        const studentName = this.studentNameInput.value.trim();
        const studentId = this.studentIdInput.value.trim();

        if (!studentName || !studentId) {
            alert('Please enter your name and student ID');
            return;
        }

        // Validate student credentials
        const validation = this.validateStudent(studentName, studentId);
        if (!validation.valid) {
            alert(validation.message);
            event.target.value = ''; // Clear file input
            return;
        }

        // Check if it's an image file
        if (!file.type.startsWith('image/')) {
            alert('Please select a valid image file');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            this.scanQRFromImage(e.target.result);
        };
        reader.readAsDataURL(file);

        // Clear the file input
        event.target.value = '';
    }

    scanQRFromImage(imageSrc) {
        const img = new Image();
        img.onload = () => {
            // Set canvas dimensions to match image
            this.canvas.width = img.width;
            this.canvas.height = img.height;

            // Draw image to canvas
            this.context.drawImage(img, 0, 0);

            // Get image data and scan for QR code
            const imageData = this.context.getImageData(0, 0, this.canvas.width, this.canvas.height);
            const code = jsQR(imageData.data, imageData.width, imageData.height);

            if (code) {
                this.handleQRCodeDetected(code.data);
            } else {
                this.showScanResult('No QR code found in the selected image. Please try another image.', 'error');
            }
        };

        img.onerror = () => {
            this.showScanResult('Failed to load the selected image. Please try another image.', 'error');
        };

        img.src = imageSrc;
    }

    updateStudentDashboard() {
        const studentId = this.studentIdInput.value.trim();

        // Always show dashboard
        const dashboard = document.getElementById('studentDashboard');
        if (dashboard) {
            dashboard.style.display = 'block';
            console.log('Dashboard shown for student ID:', studentId);
        }

        if (!studentId) {
            // Show empty state but keep dashboard visible
            document.getElementById('totalClasses').textContent = '0';
            document.getElementById('classesAttended').textContent = '0';
            document.getElementById('attendanceRate').textContent = '0%';
            document.getElementById('attendanceHistoryTable').innerHTML = '<p style="text-align: center; color: #666; padding: 20px;">Enter your Student ID to view attendance records.</p>';
            return;
        }

        // Calculate attendance statistics
        let totalClasses = 0;
        let attendedClasses = 0;
        const attendanceHistory = [];

        // Go through all classes
        Object.values(this.attendanceData).forEach(classData => {
            totalClasses++;

            // Check if this student attended this class
            const studentAttendance = classData.students.find(student => student.id === studentId);

            if (studentAttendance) {
                attendedClasses++;
                attendanceHistory.push({
                    className: classData.classInfo.name,
                    date: classData.classInfo.date,
                    time: classData.classInfo.time,
                    timestamp: studentAttendance.timestamp,
                    status: 'Present'
                });
            } else {
                // Only show as absent if the class has any attendance records (meaning it happened)
                if (classData.students.length > 0) {
                    attendanceHistory.push({
                        className: classData.classInfo.name,
                        date: classData.classInfo.date,
                        time: classData.classInfo.time,
                        timestamp: null,
                        status: 'Absent'
                    });
                }
            }
        });

        // Update statistics
        const attendanceRate = totalClasses > 0 ? Math.round((attendedClasses / totalClasses) * 100) : 0;

        document.getElementById('totalClasses').textContent = totalClasses;
        document.getElementById('classesAttended').textContent = attendedClasses;
        document.getElementById('attendanceRate').textContent = attendanceRate + '%';

        // Color code attendance rate
        const rateElement = document.getElementById('attendanceRate');
        if (attendanceRate >= 75) {
            rateElement.style.color = '#28a745';
        } else if (attendanceRate >= 50) {
            rateElement.style.color = '#ffc107';
        } else {
            rateElement.style.color = '#dc3545';
        }

        // Update attendance history table
        this.updateAttendanceHistoryTable(attendanceHistory);
    }

    updateAttendanceHistoryTable(attendanceHistory) {
        const historyTableContainer = document.getElementById('attendanceHistoryTable');

        if (attendanceHistory.length === 0) {
            historyTableContainer.innerHTML = '<p style="text-align: center; color: #666; padding: 20px;">No attendance records found.</p>';
            return;
        }

        // Sort by date (most recent first)
        attendanceHistory.sort((a, b) => new Date(b.date) - new Date(a.date));

        let tableHTML = `
            <table class="attendance-history-table">
                <thead>
                    <tr>
                        <th>Class Name</th>
                        <th>Date</th>
                        <th>Time</th>
                        <th>Status</th>
                        <th>Marked At</th>
                    </tr>
                </thead>
                <tbody>
        `;

        attendanceHistory.forEach(record => {
            const statusClass = record.status === 'Present' ? 'status-present' : 'status-absent';
            const markedTime = record.timestamp ? new Date(record.timestamp).toLocaleTimeString() : '-';

            tableHTML += `
                <tr>
                    <td><strong>${record.className}</strong></td>
                    <td>${new Date(record.date).toLocaleDateString()}</td>
                    <td>${record.time}</td>
                    <td><span class="status-badge ${statusClass}">${record.status}</span></td>
                    <td>${markedTime}</td>
                </tr>
            `;
        });

        tableHTML += '</tbody></table>';
        historyTableContainer.innerHTML = tableHTML;
    }

    // Function to get current location
    getCurrentLocation() {
        return new Promise((resolve, reject) => {
            if (!navigator.geolocation) {
                console.error('Geolocation is not supported by this browser.');
                reject('Geolocation not supported');
                return;
            }

            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const location = {
                        latitude: position.coords.latitude,
                        longitude: position.coords.longitude,
                        accuracy: position.coords.accuracy // in meters
                    };
                    resolve(location);
                },
                (error) => {
                    console.error('Error getting location:', error);
                    reject(error);
                }
            );
        });
    }

    // Function to export attendance data to CSV
    exportAttendanceCSV(classId) {
        const classData = this.attendanceData[classId];
        if (!classData) {
            alert('No data found for this class.');
            return;
        }

        let csvContent = "data:text/csv;charset=utf-8,";
        // CSV Header
        csvContent += "Student Name,Student ID,Timestamp,Latitude,Longitude,Accuracy,User Agent\r\n";

        classData.students.forEach(student => {
            const timestamp = new Date(student.timestamp).toLocaleString();
            const latitude = student.location ? student.location.latitude : 'N/A';
            const longitude = student.location ? student.location.longitude : 'N/A';
            const accuracy = student.location ? student.location.accuracy : 'N/A';
            const userAgent = student.userAgent || 'N/A';

            csvContent += `"${student.name}","${student.id}","${timestamp}","${latitude}","${longitude}","${accuracy}","${userAgent}"\r\n`;
        });

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `attendance_${classData.classInfo.name}_${classData.classInfo.date}.csv`);
        document.body.appendChild(link); // Required for Firefox

        link.click();
        document.body.removeChild(link); // Clean up
    }
}

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
    new AttendanceSystem();
});