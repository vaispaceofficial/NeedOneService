--
-- PostgreSQL database dump
--

\restrict Yeah3m8kkG43WsPS91RelUgjpTnIkwxvgrvqABFqju3ZcuNi0p6NKbJS1QsRVLf

-- Dumped from database version 18.7
-- Dumped by pg_dump version 18.7

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: admin_accounts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_accounts (
    id bigint NOT NULL,
    admin_id character varying(100) NOT NULL,
    full_name character varying(150) NOT NULL,
    password_hash text NOT NULL,
    role character varying(30) DEFAULT 'admin'::character varying NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    created_by character varying(100),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT admin_accounts_role_check CHECK (((role)::text = 'admin'::text)),
    CONSTRAINT admin_accounts_status_check CHECK (((status)::text = ANY ((ARRAY['active'::character varying, 'disabled'::character varying])::text[])))
);


--
-- Name: admin_accounts_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.admin_accounts_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: admin_accounts_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.admin_accounts_id_seq OWNED BY public.admin_accounts.id;


--
-- Name: admin_permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_permissions (
    id bigint NOT NULL,
    admin_account_id bigint NOT NULL,
    module_key character varying(60) NOT NULL,
    can_view boolean DEFAULT false NOT NULL,
    can_manage boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT admin_permissions_manage_requires_view CHECK (((can_manage = false) OR (can_view = true)))
);


--
-- Name: admin_permissions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.admin_permissions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: admin_permissions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.admin_permissions_id_seq OWNED BY public.admin_permissions.id;


--
-- Name: compliance_records; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.compliance_records (
    id bigint NOT NULL,
    partner_type character varying(50) NOT NULL,
    partner_name character varying(200) NOT NULL,
    email character varying(255),
    phone character varying(20),
    record_type character varying(100) NOT NULL,
    document_number character varying(150),
    document_url text,
    review_status character varying(30) DEFAULT 'Pending'::character varying NOT NULL,
    notes text,
    reviewed_by character varying(200),
    reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    partner_id character varying(100),
    detail text,
    admin_notes text,
    CONSTRAINT valid_review_status CHECK (((review_status)::text = ANY ((ARRAY['Pending'::character varying, 'Reviewed'::character varying, 'Rejected'::character varying])::text[])))
);


--
-- Name: compliance_records_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.compliance_records ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.compliance_records_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: internship_applications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.internship_applications (
    id bigint NOT NULL,
    student_id bigint NOT NULL,
    internship_id bigint NOT NULL,
    status character varying(30) DEFAULT 'Submitted'::character varying NOT NULL,
    applied_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT internship_applications_status_check CHECK (((status)::text = ANY ((ARRAY['Submitted'::character varying, 'Under Review'::character varying, 'Shortlisted'::character varying, 'Rejected'::character varying, 'Selected'::character varying, 'Withdrawn'::character varying])::text[])))
);


--
-- Name: internship_applications_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.internship_applications_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: internship_applications_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.internship_applications_id_seq OWNED BY public.internship_applications.id;


--
-- Name: internships; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.internships (
    id bigint NOT NULL,
    status character varying(20) DEFAULT 'Draft'::character varying NOT NULL,
    details jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT internships_status_check CHECK (((status)::text = ANY ((ARRAY['Draft'::character varying, 'Published'::character varying, 'Closed'::character varying])::text[])))
);


--
-- Name: internships_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.internships_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: internships_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.internships_id_seq OWNED BY public.internships.id;


--
-- Name: policy_document_versions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.policy_document_versions (
    id bigint NOT NULL,
    policy_document_id bigint NOT NULL,
    version_number integer NOT NULL,
    title character varying(255) NOT NULL,
    content text NOT NULL,
    published_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: policy_document_versions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.policy_document_versions ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.policy_document_versions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: policy_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.policy_documents (
    id bigint NOT NULL,
    partner_type character varying(50) NOT NULL,
    document_type character varying(50) NOT NULL,
    title character varying(255) NOT NULL,
    content text DEFAULT ''::text NOT NULL,
    status character varying(30) DEFAULT 'Not configured'::character varying NOT NULL,
    current_version integer DEFAULT 0 NOT NULL,
    published_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT valid_document_type CHECK (((document_type)::text = ANY ((ARRAY['Terms & Conditions'::character varying, 'Privacy Policy'::character varying])::text[]))),
    CONSTRAINT valid_policy_status CHECK (((status)::text = ANY ((ARRAY['Not configured'::character varying, 'Draft'::character varying, 'Published'::character varying])::text[])))
);


--
-- Name: policy_documents_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.policy_documents ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.policy_documents_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: student_auth; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_auth (
    id bigint NOT NULL,
    student_id bigint NOT NULL,
    password_hash text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: student_auth_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.student_auth_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_auth_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.student_auth_id_seq OWNED BY public.student_auth.id;


--
-- Name: students; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.students (
    id bigint NOT NULL,
    full_name character varying(150) NOT NULL,
    mobile character varying(10) NOT NULL,
    email character varying(255) NOT NULL,
    status character varying(30) DEFAULT 'Pending Review'::character varying NOT NULL,
    application_data jsonb DEFAULT '{}'::jsonb NOT NULL,
    legal_acceptance jsonb DEFAULT '{}'::jsonb NOT NULL,
    profile_photo_name character varying(255),
    education_proof_name character varying(255),
    submitted_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    password_hash text
);


--
-- Name: students_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.students_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: students_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.students_id_seq OWNED BY public.students.id;


--
-- Name: vendor_auth; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.vendor_auth (
    id bigint NOT NULL,
    vendor_id bigint NOT NULL,
    password_hash text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: vendor_auth_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.vendor_auth_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: vendor_auth_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.vendor_auth_id_seq OWNED BY public.vendor_auth.id;


--
-- Name: vendor_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.vendor_documents (
    id bigint NOT NULL,
    vendor_id bigint NOT NULL,
    document_type character varying(50) NOT NULL,
    original_filename character varying(255) NOT NULL,
    storage_key text NOT NULL,
    mime_type character varying(100) NOT NULL,
    file_size bigint NOT NULL,
    review_status character varying(30) DEFAULT 'Pending Review'::character varying NOT NULL,
    admin_notes text,
    uploaded_at timestamp with time zone DEFAULT now() NOT NULL,
    reviewed_at timestamp with time zone,
    CONSTRAINT vendor_documents_file_size_check CHECK ((file_size > 0)),
    CONSTRAINT vendor_documents_review_status_check CHECK (((review_status)::text = ANY ((ARRAY['Pending Review'::character varying, 'Approved'::character varying, 'Rejected'::character varying])::text[])))
);


--
-- Name: vendor_documents_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.vendor_documents_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: vendor_documents_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.vendor_documents_id_seq OWNED BY public.vendor_documents.id;


--
-- Name: vendors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.vendors (
    id bigint NOT NULL,
    vendor_code character varying(50),
    full_name character varying(150) NOT NULL,
    mobile character varying(20) NOT NULL,
    email character varying(255) NOT NULL,
    business_name character varying(200) NOT NULL,
    business_type character varying(100),
    business_category character varying(150),
    gst_number character varying(30),
    pan_number character varying(20),
    business_address text,
    city character varying(100),
    state character varying(100),
    pincode character varying(10),
    registration_data jsonb DEFAULT '{}'::jsonb NOT NULL,
    legal_acceptance jsonb DEFAULT '{}'::jsonb NOT NULL,
    status character varying(30) DEFAULT 'Pending Review'::character varying NOT NULL,
    admin_notes text,
    reviewed_by character varying(150),
    reviewed_at timestamp with time zone,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT vendors_status_check CHECK (((status)::text = ANY ((ARRAY['Pending Review'::character varying, 'Approved'::character varying, 'Rejected'::character varying, 'Suspended'::character varying])::text[])))
);


--
-- Name: vendors_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.vendors_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: vendors_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.vendors_id_seq OWNED BY public.vendors.id;


--
-- Name: admin_accounts id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_accounts ALTER COLUMN id SET DEFAULT nextval('public.admin_accounts_id_seq'::regclass);


--
-- Name: admin_permissions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_permissions ALTER COLUMN id SET DEFAULT nextval('public.admin_permissions_id_seq'::regclass);


--
-- Name: internship_applications id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.internship_applications ALTER COLUMN id SET DEFAULT nextval('public.internship_applications_id_seq'::regclass);


--
-- Name: internships id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.internships ALTER COLUMN id SET DEFAULT nextval('public.internships_id_seq'::regclass);


--
-- Name: student_auth id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_auth ALTER COLUMN id SET DEFAULT nextval('public.student_auth_id_seq'::regclass);


--
-- Name: students id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students ALTER COLUMN id SET DEFAULT nextval('public.students_id_seq'::regclass);


--
-- Name: vendor_auth id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendor_auth ALTER COLUMN id SET DEFAULT nextval('public.vendor_auth_id_seq'::regclass);


--
-- Name: vendor_documents id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendor_documents ALTER COLUMN id SET DEFAULT nextval('public.vendor_documents_id_seq'::regclass);


--
-- Name: vendors id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendors ALTER COLUMN id SET DEFAULT nextval('public.vendors_id_seq'::regclass);


--
-- Name: admin_accounts admin_accounts_admin_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_accounts
    ADD CONSTRAINT admin_accounts_admin_id_key UNIQUE (admin_id);


--
-- Name: admin_accounts admin_accounts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_accounts
    ADD CONSTRAINT admin_accounts_pkey PRIMARY KEY (id);


--
-- Name: admin_permissions admin_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_permissions
    ADD CONSTRAINT admin_permissions_pkey PRIMARY KEY (id);


--
-- Name: admin_permissions admin_permissions_unique_module; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_permissions
    ADD CONSTRAINT admin_permissions_unique_module UNIQUE (admin_account_id, module_key);


--
-- Name: compliance_records compliance_records_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.compliance_records
    ADD CONSTRAINT compliance_records_pkey PRIMARY KEY (id);


--
-- Name: internship_applications internship_applications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.internship_applications
    ADD CONSTRAINT internship_applications_pkey PRIMARY KEY (id);


--
-- Name: internships internships_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.internships
    ADD CONSTRAINT internships_pkey PRIMARY KEY (id);


--
-- Name: policy_document_versions policy_document_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.policy_document_versions
    ADD CONSTRAINT policy_document_versions_pkey PRIMARY KEY (id);


--
-- Name: policy_document_versions policy_document_versions_policy_document_id_version_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.policy_document_versions
    ADD CONSTRAINT policy_document_versions_policy_document_id_version_number_key UNIQUE (policy_document_id, version_number);


--
-- Name: policy_documents policy_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.policy_documents
    ADD CONSTRAINT policy_documents_pkey PRIMARY KEY (id);


--
-- Name: student_auth student_auth_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_auth
    ADD CONSTRAINT student_auth_pkey PRIMARY KEY (id);


--
-- Name: student_auth student_auth_student_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_auth
    ADD CONSTRAINT student_auth_student_id_key UNIQUE (student_id);


--
-- Name: students students_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_pkey PRIMARY KEY (id);


--
-- Name: policy_documents unique_policy_document; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.policy_documents
    ADD CONSTRAINT unique_policy_document UNIQUE (partner_type, document_type);


--
-- Name: internship_applications unique_student_internship; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.internship_applications
    ADD CONSTRAINT unique_student_internship UNIQUE (student_id, internship_id);


--
-- Name: vendor_auth vendor_auth_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendor_auth
    ADD CONSTRAINT vendor_auth_pkey PRIMARY KEY (id);


--
-- Name: vendor_auth vendor_auth_vendor_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendor_auth
    ADD CONSTRAINT vendor_auth_vendor_id_key UNIQUE (vendor_id);


--
-- Name: vendor_documents vendor_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendor_documents
    ADD CONSTRAINT vendor_documents_pkey PRIMARY KEY (id);


--
-- Name: vendor_documents vendor_documents_storage_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendor_documents
    ADD CONSTRAINT vendor_documents_storage_key_key UNIQUE (storage_key);


--
-- Name: vendors vendors_mobile_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendors
    ADD CONSTRAINT vendors_mobile_key UNIQUE (mobile);


--
-- Name: vendors vendors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendors
    ADD CONSTRAINT vendors_pkey PRIMARY KEY (id);


--
-- Name: vendors vendors_vendor_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendors
    ADD CONSTRAINT vendors_vendor_code_key UNIQUE (vendor_code);


--
-- Name: idx_admin_permissions_account; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_admin_permissions_account ON public.admin_permissions USING btree (admin_account_id);


--
-- Name: idx_compliance_partner_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_compliance_partner_type ON public.compliance_records USING btree (partner_type);


--
-- Name: idx_compliance_review_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_compliance_review_status ON public.compliance_records USING btree (review_status);


--
-- Name: idx_internship_applications_internship; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_internship_applications_internship ON public.internship_applications USING btree (internship_id);


--
-- Name: idx_internship_applications_student; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_internship_applications_student ON public.internship_applications USING btree (student_id);


--
-- Name: idx_internships_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_internships_created_at ON public.internships USING btree (created_at DESC);


--
-- Name: idx_internships_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_internships_status ON public.internships USING btree (status);


--
-- Name: idx_student_auth_student_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_auth_student_id ON public.student_auth USING btree (student_id);


--
-- Name: students_email_unique_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX students_email_unique_idx ON public.students USING btree (lower((email)::text));


--
-- Name: students_mobile_unique_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX students_mobile_unique_idx ON public.students USING btree (mobile);


--
-- Name: vendor_documents_vendor_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX vendor_documents_vendor_idx ON public.vendor_documents USING btree (vendor_id);


--
-- Name: vendors_email_unique_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX vendors_email_unique_idx ON public.vendors USING btree (lower((email)::text));


--
-- Name: vendors_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX vendors_status_idx ON public.vendors USING btree (status);


--
-- Name: admin_permissions admin_permissions_admin_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_permissions
    ADD CONSTRAINT admin_permissions_admin_account_id_fkey FOREIGN KEY (admin_account_id) REFERENCES public.admin_accounts(id) ON DELETE CASCADE;


--
-- Name: internship_applications internship_applications_internship_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.internship_applications
    ADD CONSTRAINT internship_applications_internship_id_fkey FOREIGN KEY (internship_id) REFERENCES public.internships(id) ON DELETE CASCADE;


--
-- Name: internship_applications internship_applications_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.internship_applications
    ADD CONSTRAINT internship_applications_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: policy_document_versions policy_document_versions_policy_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.policy_document_versions
    ADD CONSTRAINT policy_document_versions_policy_document_id_fkey FOREIGN KEY (policy_document_id) REFERENCES public.policy_documents(id) ON DELETE CASCADE;


--
-- Name: student_auth student_auth_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_auth
    ADD CONSTRAINT student_auth_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: vendor_auth vendor_auth_vendor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendor_auth
    ADD CONSTRAINT vendor_auth_vendor_id_fkey FOREIGN KEY (vendor_id) REFERENCES public.vendors(id) ON DELETE CASCADE;


--
-- Name: vendor_documents vendor_documents_vendor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendor_documents
    ADD CONSTRAINT vendor_documents_vendor_id_fkey FOREIGN KEY (vendor_id) REFERENCES public.vendors(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict Yeah3m8kkG43WsPS91RelUgjpTnIkwxvgrvqABFqju3ZcuNi0p6NKbJS1QsRVLf

