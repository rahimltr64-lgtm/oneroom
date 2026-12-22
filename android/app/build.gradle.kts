plugins {
    id("com.android.application")
}

android {
    namespace = "com.oneroom.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.oneroom.app"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
