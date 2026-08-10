IF DB_ID(N'JobOpportunities') IS NULL
BEGIN
    CREATE DATABASE JobOpportunities;
END;
GO

USE JobOpportunities;
GO

IF OBJECT_ID(N'dbo.Applicants', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Applicants (
        Id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_Applicants PRIMARY KEY,
        ApplicationReference NVARCHAR(30) NOT NULL CONSTRAINT UQ_Applicants_Reference UNIQUE,
        OpportunityArea NVARCHAR(50) NOT NULL,
        Position NVARCHAR(200) NOT NULL,
        FullName NVARCHAR(200) NOT NULL,
        Nationality NVARCHAR(100) NULL,
        Mobile NVARCHAR(30) NOT NULL,
        Email NVARCHAR(320) NOT NULL,
        CurrentSalary DECIMAL(12, 2) NOT NULL,
        ExpectedSalary DECIMAL(12, 2) NOT NULL,
        PreferredLanguage NVARCHAR(10) NOT NULL,
        ConsentGiven BIT NOT NULL,
        Status NVARCHAR(30) NOT NULL CONSTRAINT DF_Applicants_Status DEFAULT N'new',
        Source NVARCHAR(50) NOT NULL CONSTRAINT DF_Applicants_Source DEFAULT N'careers-form',
        CreatedAt DATETIME2(0) NOT NULL CONSTRAINT DF_Applicants_CreatedAt DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIME2(0) NOT NULL CONSTRAINT DF_Applicants_UpdatedAt DEFAULT SYSUTCDATETIME()
    );

    CREATE INDEX IX_Applicants_Email ON dbo.Applicants (Email);
    CREATE INDEX IX_Applicants_Position ON dbo.Applicants (Position);
    CREATE INDEX IX_Applicants_CreatedAt ON dbo.Applicants (CreatedAt DESC);
END;
GO

IF COL_LENGTH(N'dbo.Applicants', N'Nationality') IS NULL
BEGIN
    ALTER TABLE dbo.Applicants ADD Nationality NVARCHAR(100) NULL;
END;
GO

IF COL_LENGTH(N'dbo.Applicants', N'CurrentSalary') IS NULL
BEGIN
    ALTER TABLE dbo.Applicants ADD CurrentSalary DECIMAL(12, 2) NULL;
END;
GO

IF COL_LENGTH(N'dbo.Applicants', N'ExpectedSalary') IS NULL
BEGIN
    ALTER TABLE dbo.Applicants ADD ExpectedSalary DECIMAL(12, 2) NULL;
END;
GO

IF COL_LENGTH(N'dbo.Applicants', N'InterviewDecision') IS NULL
BEGIN
    ALTER TABLE dbo.Applicants ADD InterviewDecision NVARCHAR(50) NULL;
END;
GO

IF COL_LENGTH(N'dbo.Applicants', N'ReassignedPosition') IS NULL
BEGIN
    ALTER TABLE dbo.Applicants ADD ReassignedPosition NVARCHAR(200) NULL;
END;
GO

IF OBJECT_ID(N'dbo.ApplicantDocuments', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ApplicantDocuments (
        Id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_ApplicantDocuments PRIMARY KEY,
        ApplicantId UNIQUEIDENTIFIER NOT NULL,
        DocumentType NVARCHAR(30) NOT NULL,
        OriginalFileName NVARCHAR(260) NOT NULL,
        StoredFileName NVARCHAR(260) NOT NULL,
        RelativePath NVARCHAR(500) NOT NULL,
        MimeType NVARCHAR(100) NOT NULL,
        FileSizeBytes BIGINT NOT NULL,
        CreatedAt DATETIME2(0) NOT NULL CONSTRAINT DF_ApplicantDocuments_CreatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_ApplicantDocuments_Applicants
            FOREIGN KEY (ApplicantId) REFERENCES dbo.Applicants(Id) ON DELETE CASCADE,
        CONSTRAINT CK_ApplicantDocuments_Type
            CHECK (DocumentType IN (N'cv', N'iqama', N'licenses'))
    );

    CREATE INDEX IX_ApplicantDocuments_ApplicantId ON dbo.ApplicantDocuments (ApplicantId);
END;
GO

IF OBJECT_ID(N'dbo.StaffUsers', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.StaffUsers (
        Id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_StaffUsers PRIMARY KEY,
        FullName NVARCHAR(200) NOT NULL,
        Email NVARCHAR(320) NOT NULL CONSTRAINT UQ_StaffUsers_Email UNIQUE,
        Role NVARCHAR(30) NOT NULL,
        PasswordHash NVARCHAR(500) NOT NULL,
        IsActive BIT NOT NULL CONSTRAINT DF_StaffUsers_IsActive DEFAULT 1,
        CreatedAt DATETIME2(0) NOT NULL CONSTRAINT DF_StaffUsers_CreatedAt DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIME2(0) NOT NULL CONSTRAINT DF_StaffUsers_UpdatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT CK_StaffUsers_Role CHECK (Role IN (N'admin', N'screener', N'interviewer'))
    );

    CREATE INDEX IX_StaffUsers_Role ON dbo.StaffUsers (Role);
END;
GO

IF OBJECT_ID(N'dbo.ApplicantAuditEvents', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ApplicantAuditEvents (
        Id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_ApplicantAuditEvents PRIMARY KEY,
        ApplicantId UNIQUEIDENTIFIER NOT NULL,
        StaffUserId UNIQUEIDENTIFIER NOT NULL,
        FieldName NVARCHAR(80) NOT NULL,
        OldValue NVARCHAR(500) NULL,
        NewValue NVARCHAR(500) NULL,
        CreatedAt DATETIME2(0) NOT NULL CONSTRAINT DF_ApplicantAuditEvents_CreatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_ApplicantAuditEvents_Applicants
            FOREIGN KEY (ApplicantId) REFERENCES dbo.Applicants(Id) ON DELETE CASCADE,
        CONSTRAINT FK_ApplicantAuditEvents_StaffUsers
            FOREIGN KEY (StaffUserId) REFERENCES dbo.StaffUsers(Id)
    );

    CREATE INDEX IX_ApplicantAuditEvents_ApplicantId ON dbo.ApplicantAuditEvents (ApplicantId, CreatedAt DESC);
END;
GO
