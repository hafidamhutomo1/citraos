export type UserRole =
    | 'SUPER_ADMIN'
    | 'OPERATOR'          // <-- TAMBAHKAN INI
    | 'KEPALA_SEKOLAH'
    | 'GURU'
    | 'WALI_KELAS'
    | 'SISWA'
    | 'ORANG_TUA';

export type QuestionType = 'PG' | 'PG_KOMPLEKS' | 'ISIAN_SINGKAT' | 'TRUE_FALSE' | 'ESSAY';
export type DifficultyLevel = 'MUDAH' | 'SEDANG' | 'SULIT';

export interface Profile {
    id: string;
    full_name: string;
    nisn_nip: string | null;
    role: UserRole;
    phone_number: string | null;
    avatar_url: string | null;
    class_id: string | null;
    mapel_id: string | null; // <-- TAMBAHKAN INI
    created_at: string;
    updated_at: string;
}

export interface AcademicYear {
    id: string;
    year_name: string;
    semester: 'GANJIL' | 'GENAP';
    is_active: boolean;
    created_at: string;
}

export interface ClassItem {
    id: string;
    name: string;
    grade_level: number;
    major: string;
    created_at: string;
}

export interface Subject {
    id: string;
    code: string;
    name: string;
    created_at: string;
}

export interface QuestionBank {
    id: string;
    title: string;
    subject: string | null;
    grade_level: string | null;
    description?: string | null;
    created_at?: string;
}

export interface QuestionOption {
    id: string;
    text: string;
    isCorrect: boolean;
    image?: string;
}

export interface QuestionStatement {
    id: string;
    text: string;
    isTrue: boolean;
}

export interface Question {
    id: string;
    bank_id: string;
    type: QuestionType;
    points: number;
    difficulty?: DifficultyLevel;
    reading_text?: string | null;
    question_text: string;
    explanation?: string | null;
    image?: string | null;
    options?: QuestionOption[] | null;
    statements?: QuestionStatement[] | null;
    correct_answer?: string | string[] | null;
    correct_option?: string | null;
    created_at?: string;
}

export interface Exam {
    id: string;
    bank_id: string;
    title: string;
    duration_minutes: number;
    is_active: boolean;
    created_at: string;
}

export type AttendanceStatus = 'HADIR' | 'IZIN' | 'SAKIT' | 'ALPA';

export interface Attendance {
    id: string;
    user_id: string;
    class_id: string | null;
    date: string;
    status: AttendanceStatus;
    notes: string | null;
    created_at: string;
}

export interface Database {
    public: {
        Tables: {
            profiles: {
                Row: Profile;
                Insert: Omit<Profile, 'created_at' | 'updated_at'>;
                Update: Partial<Omit<Profile, 'id'>>;
            };
            academic_years: {
                Row: AcademicYear;
                Insert: Omit<AcademicYear, 'id' | 'created_at'>;
                Update: Partial<Omit<AcademicYear, 'id'>>;
            };
            classes: {
                Row: ClassItem;
                Insert: Omit<ClassItem, 'id' | 'created_at'>;
                Update: Partial<Omit<ClassItem, 'id'>>;
            };
            subjects: {
                Row: Subject;
                Insert: Omit<Subject, 'id' | 'created_at'>;
                Update: Partial<Omit<Subject, 'id'>>;
            };
            question_banks: {
                Row: QuestionBank;
                Insert: Omit<QuestionBank, 'id' | 'created_at'>;
                Update: Partial<Omit<QuestionBank, 'id'>>;
            };
            questions: {
                Row: Question;
                Insert: Omit<Question, 'created_at'>;
                Update: Partial<Omit<Question, 'id'>>;
            };
        };
        Enums: {
            app_role: UserRole;
        };
    };
}