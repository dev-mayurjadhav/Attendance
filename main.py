
import os
import json
import urllib.parse
from http.server import HTTPServer, BaseHTTPRequestHandler
from database import AttendanceDatabase

class AttendanceHandler(BaseHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        self.db = AttendanceDatabase()
        super().__init__(*args, **kwargs)

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def do_GET(self):
        if self.path == '/' or self.path == '/index.html':
            self.serve_file('index.html', 'text/html')
        elif self.path == '/style.css':
            self.serve_file('style.css', 'text/css')
        elif self.path == '/script.js':
            self.serve_file('script.js', 'application/javascript')
        elif self.path.startswith('/api/attendance/class/'):
            class_id = self.path.split('/')[-1]
            self.handle_get_class_attendance(class_id)
        elif self.path.startswith('/api/attendance/student/'):
            student_id = self.path.split('/')[-1]
            self.handle_get_student_attendance(student_id)
        elif self.path.startswith('/api/student/'):
            student_id = self.path.split('/')[-1]
            self.handle_get_student(student_id)
        else:
            self.send_error(404)

    def do_POST(self):
        if self.path == '/api/attendance':
            self.handle_mark_attendance()
        elif self.path == '/api/class':
            self.handle_create_class()
        else:
            self.send_error(404)

    def serve_file(self, filename, content_type):
        try:
            with open(filename, 'r', encoding='utf-8') as f:
                content = f.read()
            self.send_response(200)
            self.send_header('Content-Type', content_type)
            self.end_headers()
            self.wfile.write(content.encode('utf-8'))
        except FileNotFoundError:
            self.send_error(404)

    def handle_mark_attendance(self):
        try:
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            data = json.loads(post_data.decode('utf-8'))

            student_id = data.get('student_id')
            class_id = data.get('class_id')
            location = data.get('location')
            user_agent = data.get('user_agent')

            # Validate student exists
            student = self.db.get_student(student_id)
            if not student:
                self.send_json_response({'success': False, 'error': 'Student not found'})
                return

            success = self.db.mark_attendance(student_id, class_id, location, user_agent)
            
            if success:
                self.send_json_response({'success': True})
            else:
                self.send_json_response({'success': False, 'error': 'Already marked'})

        except Exception as e:
            print(f"Error marking attendance: {e}")
            self.send_json_response({'success': False, 'error': 'Server error'})

    def handle_create_class(self):
        try:
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            data = json.loads(post_data.decode('utf-8'))

            success = self.db.create_class(data)
            self.send_json_response({'success': success})

        except Exception as e:
            print(f"Error creating class: {e}")
            self.send_json_response({'success': False, 'error': 'Server error'})

    def handle_get_class_attendance(self, class_id):
        try:
            attendance = self.db.get_class_attendance(class_id)
            self.send_json_response({'success': True, 'data': attendance})
        except Exception as e:
            print(f"Error getting class attendance: {e}")
            self.send_json_response({'success': False, 'error': 'Server error'})

    def handle_get_student_attendance(self, student_id):
        try:
            attendance = self.db.get_student_attendance(student_id)
            self.send_json_response({'success': True, 'data': attendance})
        except Exception as e:
            print(f"Error getting student attendance: {e}")
            self.send_json_response({'success': False, 'error': 'Server error'})

    def handle_get_student(self, student_id):
        try:
            student = self.db.get_student(student_id)
            if student:
                self.send_json_response({'success': True, 'data': student})
            else:
                self.send_json_response({'success': False, 'error': 'Student not found'})
        except Exception as e:
            print(f"Error getting student: {e}")
            self.send_json_response({'success': False, 'error': 'Server error'})

    def send_json_response(self, data):
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        self.wfile.write(json.dumps(data).encode('utf-8'))

if __name__ == '__main__':
    server = HTTPServer(('0.0.0.0', 5000), AttendanceHandler)
    print("Server running on port 5000")
    server.serve_forever()
