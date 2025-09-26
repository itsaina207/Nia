import solc from 'solc';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Function to compile Solidity contract
function compileContract() {
  // Read the Solidity source code
  const contractPath = path.join(__dirname, '../contracts/EscrowContract.sol');
  const source = fs.readFileSync(contractPath, 'utf8');

  // Import resolver for OpenZeppelin contracts
  function findImports(importPath) {
    try {
      let resolvedPath;
      if (importPath.startsWith('@openzeppelin/')) {
        resolvedPath = path.join(__dirname, '../node_modules', importPath);
      } else {
        resolvedPath = path.join(__dirname, '../contracts', importPath);
      }
      
      console.log(`Resolving import: ${importPath} -> ${resolvedPath}`);
      
      if (fs.existsSync(resolvedPath)) {
        return {
          contents: fs.readFileSync(resolvedPath, 'utf8')
        };
      } else {
        console.warn(`File not found: ${resolvedPath}`);
        return { error: `File not found: ${importPath}` };
      }
    } catch (error) {
      console.error(`Error resolving import ${importPath}:`, error.message);
      return { error: `Error resolving import: ${importPath}` };
    }
  }

  const input = {
    language: 'Solidity',
    sources: {
      'EscrowContract.sol': {
        content: source,
      },
    },
    settings: {
      outputSelection: {
        '*': {
          '*': ['*'],
        },
      },
    },
  };

  console.log('Compiling Solidity contract...');
  const output = JSON.parse(solc.compile(JSON.stringify(input), { import: findImports }));

  // Check for compilation errors
  if (output.errors) {
    output.errors.forEach((error) => {
      console.error('Compilation error:', error.formattedMessage);
    });
  }

  if (output.contracts && output.contracts['EscrowContract.sol'] && output.contracts['EscrowContract.sol']['EscrowContract']) {
    const contract = output.contracts['EscrowContract.sol']['EscrowContract'];
    
    console.log('✅ Contract compiled successfully!');
    
    // Save bytecode and ABI
    const buildDir = path.join(__dirname, '../build');
    if (!fs.existsSync(buildDir)) {
      fs.mkdirSync(buildDir, { recursive: true });
    }
    
    // Save contract artifacts
    const contractArtifact = {
      contractName: 'EscrowContract',
      abi: contract.abi,
      bytecode: contract.evm.bytecode.object,
      sourceMap: contract.evm.bytecode.sourceMap,
      deployedBytecode: contract.evm.deployedBytecode?.object,
      deployedSourceMap: contract.evm.deployedBytecode?.sourceMap,
      compiledAt: new Date().toISOString()
    };
    
    fs.writeFileSync(
      path.join(buildDir, 'EscrowContract.json'),
      JSON.stringify(contractArtifact, null, 2)
    );
    
    console.log('📁 Contract artifacts saved to build/EscrowContract.json');
    
    return contractArtifact;
  } else {
    throw new Error('Contract compilation failed');
  }
}

// Run compilation if this script is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    compileContract();
  } catch (error) {
    console.error('❌ Compilation failed:', error.message);
    process.exit(1);
  }
}

export { compileContract };