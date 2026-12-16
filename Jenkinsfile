pipeline {
  agent any
  options {
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '12'))
    timeout(time: 20, unit: 'MINUTES')
  }
  triggers { pollSCM('H/2 * * * *') }
  stages {
    stage('Test and build') {
      steps {
        sh 'docker build --pull --build-arg RUN_TESTS=true -t saigon-rush:$GIT_COMMIT .'
      }
    }
    stage('Deploy') {
      steps {
        sh 'sh tools/deploy.sh'
      }
    }
  }
}
