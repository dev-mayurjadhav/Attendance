
import os
import psycopg2
from psycopg2.extras import RealDictCursor
import json
from datetime import datetime

class AttendanceDatabase:
    def __init__(self):
        # Database connection parameters
        self.db_params = {
            'host': os.getenv('DB_HOST', 'localhost'),
            'database': os.getenv('DB_NAME', 'attendance_system'),
            'user': os.getenv('DB_USER', 'postgres'),
            'password': os.getenv('DB_PASSWORD', 'password'),
            'port': os.getenv('DB_PORT', '5432')
        }
        self.init_database()
    
    def get_connection(self):
        """Get database connection"""
        try:
            conn = psycopg2.connect(**self.db_params)
            return conn
        except psycopg2.Error as e:
            print(f"Database connection error: {e}")
            return None
    
    def init_database(self):
        """Initialize database tables"""
        conn = self.get_connection()
        if not conn:
            return
        
        try:
            cursor = conn.cursor()
            
            # Create students table
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS students (
                    id VARCHAR(10) PRIMARY KEY,
                    name VARCHAR(100) NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            """)
            
            # Create classes table
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS classes (
                    id VARCHAR(50) PRIMARY KEY,
                    name VARCHAR(100) NOT NULL,
                    date DATE NOT NULL,
                    time TIME NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            """)
            
            # Create attendance table
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS attendance (
                    id SERIAL PRIMARY KEY,
                    student_id VARCHAR(10) REFERENCES students(id),
                    class_id VARCHAR(50) REFERENCES classes(id),
                    marked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    latitude DECIMAL(10, 8),
                    longitude DECIMAL(11, 8),
                    user_agent TEXT
                )
            """)
            
            # Insert default students
            students_data = [
                ('1234', 'Mayur'),
                ('1243', 'Pratik'),
                ('1122', 'Aadi')
            ]
            
            for student_id, name in students_data:
                cursor.execute("""
                    INSERT INTO students (id, name) 
                    VALUES (%s, %s) 
                    ON CONFLICT (id) DO NOTHING
                """, (student_id, name))
            
            conn.commit()
            print("Database initialized successfully")
            
        except psycopg2.Error as e:
            print(f"Database initialization error: {e}")
            conn.rollback()
        finally:
            cursor.close()
            conn.close()
    
    def get_student(self, student_id):
        """Get student by ID"""
        conn = self.get_connection()
        if not conn:
            return None
        
        try:
            cursor = conn.cursor(cursor_factory=RealDictCursor)
            cursor.execute("SELECT * FROM students WHERE id = %s", (student_id,))
            student = cursor.fetchone()
            return dict(student) if student else None
        except psycopg2.Error as e:
            print(f"Error fetching student: {e}")
            return None
        finally:
            cursor.close()
            conn.close()
    
    def create_class(self, class_data):
        """Create a new class"""
        conn = self.get_connection()
        if not conn:
            return False
        
        try:
            cursor = conn.cursor()
            cursor.execute("""
                INSERT INTO classes (id, name, date, time) 
                VALUES (%s, %s, %s, %s)
                ON CONFLICT (id) DO UPDATE SET
                name = EXCLUDED.name,
                date = EXCLUDED.date,
                time = EXCLUDED.time
            """, (class_data['id'], class_data['name'], class_data['date'], class_data['time']))
            
            conn.commit()
            return True
        except psycopg2.Error as e:
            print(f"Error creating class: {e}")
            conn.rollback()
            return False
        finally:
            cursor.close()
            conn.close()
    
    def mark_attendance(self, student_id, class_id, location=None, user_agent=None):
        """Mark attendance for a student"""
        conn = self.get_connection()
        if not conn:
            return False
        
        try:
            cursor = conn.cursor()
            
            # Check if attendance already exists
            cursor.execute("""
                SELECT id FROM attendance 
                WHERE student_id = %s AND class_id = %s
            """, (student_id, class_id))
            
            if cursor.fetchone():
                return False  # Already marked
            
            # Insert attendance record
            latitude = location['latitude'] if location else None
            longitude = location['longitude'] if location else None
            
            cursor.execute("""
                INSERT INTO attendance (student_id, class_id, latitude, longitude, user_agent)
                VALUES (%s, %s, %s, %s, %s)
            """, (student_id, class_id, latitude, longitude, user_agent))
            
            conn.commit()
            return True
        except psycopg2.Error as e:
            print(f"Error marking attendance: {e}")
            conn.rollback()
            return False
        finally:
            cursor.close()
            conn.close()
    
    def get_class_attendance(self, class_id):
        """Get attendance for a specific class"""
        conn = self.get_connection()
        if not conn:
            return []
        
        try:
            cursor = conn.cursor(cursor_factory=RealDictCursor)
            cursor.execute("""
                SELECT s.name, s.id as student_id, a.marked_at
                FROM attendance a
                JOIN students s ON a.student_id = s.id
                WHERE a.class_id = %s
                ORDER BY a.marked_at
            """, (class_id,))
            
            results = cursor.fetchall()
            return [dict(row) for row in results]
        except psycopg2.Error as e:
            print(f"Error fetching class attendance: {e}")
            return []
        finally:
            cursor.close()
            conn.close()
    
    def get_student_attendance(self, student_id):
        """Get attendance history for a student"""
        conn = self.get_connection()
        if not conn:
            return []
        
        try:
            cursor = conn.cursor(cursor_factory=RealDictCursor)
            cursor.execute("""
                SELECT c.name as class_name, c.date, c.time, a.marked_at
                FROM attendance a
                JOIN classes c ON a.class_id = c.id
                WHERE a.student_id = %s
                ORDER BY c.date DESC, c.time DESC
            """, (student_id,))
            
            results = cursor.fetchall()
            return [dict(row) for row in results]
        except psycopg2.Error as e:
            print(f"Error fetching student attendance: {e}")
            return []
        finally:
            cursor.close()
            conn.close()
    
    def get_all_classes(self):
        """Get all classes"""
        conn = self.get_connection()
        if not conn:
            return []
        
        try:
            cursor = conn.cursor(cursor_factory=RealDictCursor)
            cursor.execute("SELECT * FROM classes ORDER BY date DESC, time DESC")
            results = cursor.fetchall()
            return [dict(row) for row in results]
        except psycopg2.Error as e:
            print(f"Error fetching classes: {e}")
            return []
        finally:
            cursor.close()
            conn.close()
