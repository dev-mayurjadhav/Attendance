
class AttendanceSystem {
    constructor() {
        this.attendanceData = JSON.parse(localStorage.getItem('attendanceData')) || {};
        this.currentClass = null;
        this.video = null;
        this.canvas = null;
        this.context = null;
        this.scanning = false;
        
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
    }

    async startScanning() {
        const studentName = this.studentNameInput.value.trim();
        const studentId = this.studentIdInput.value.trim();

        if (!studentName || !studentId) {
            alert('Please enter your name and student ID');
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
                // Mark attendance
                this.attendanceData[classInfo.id].students.push({
                    name: studentName,
                    id: studentId,
                    timestamp: Date.now()
                });

                this.saveAttendanceData();
                this.showScanResult(
                    `Attendance marked successfully for ${classInfo.name}!`, 
                    'success'
                );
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
}

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
    new AttendanceSystem();
});
