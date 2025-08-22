// Import required Sui SDK modules
import {Transaction} from "@mysten/sui/transactions";
import {SuiClient} from "@mysten/sui/client";
import {bcs} from "@mysten/sui/bcs";

// Constants for DeepBook protocol on Sui mainnet
const DEEPBOOK_PACKAGE_ID = "0x2c8d603bc51326b8c13cef9dd07031a408a48dddb541963357661df5d3204809"
const SUI_COIN_TYPE = "0x2::sui::SUI"
const USDC_COIN_TYPE = "0xdba34672e30cb065b1f93e3ab55318768fd6fef66c15942c9f7cb846e2f900e7::usdc::USDC"
const REGISTRY_ID = "0xaf16199a2dff736e9f07a845f23c5da6df6f756eddb631aed9d24a93efc4549d"

// Sui network URL
const SUI_NETWORK = "https://fullnode.mainnet.sui.io:443"

 // Initialize Sui client connected to specified network
const client = new SuiClient({url: SUI_NETWORK})
   
// Function to get pool ID for a specific asset pair
async function getPoolId(
  PACKAGE: string,
  COIN1: string,
  COIN2: string,
  REGISTRY: string
): Promise<string> {
     // Create a new transaction to interact with DeepBook
    const get_pool_tx = new Transaction()

    // Prepare the Move call to get pool ID for SUI/USDC pair
    get_pool_tx.moveCall({
        package: PACKAGE,  // DeepBook package ID
        module: "pool",                // Module containing pool operations
        function: "get_pool_id_by_asset",  // Function to get pool ID
        typeArguments: [
            COIN1,    // Base asset
            COIN2    // Quote asset
        ],
        arguments: [
            get_pool_tx.object(REGISTRY)  // Registry ID for the pool
        ]
    })

    // Execute the transaction in dev mode to get the pool ID
    const result = await client.devInspectTransactionBlock({
        sender: DEEPBOOK_PACKAGE_ID,
        transactionBlock: get_pool_tx
    });

    // Check if the transaction was successful
    if (!result?.results?.[0]?.returnValues?.[0]?.[0]) {
        throw new Error('Failed to get pool ID from devInspectTransactionBlock');
    }

    // Parse the pool ID from the bytes returned by devInspectTransactionBlock
    const pool_id = bcs.Address.parse(new Uint8Array(
        result.results[0].returnValues[0][0]
    ))

    return pool_id;
}

// Function to get the mid price of a specific asset pair
async function getPrice(
    pool_id: string,
    package_id: string,
    coin1: string,
    coin2: string
): Promise<BigInt> {
    const mid_price_tx = new Transaction()

    // Prepare the Move call to get the mid price
    mid_price_tx.moveCall({
        package: package_id,
        module: "pool",
        function: "mid_price",
        typeArguments: [
            coin1,
            coin2
        ],
        arguments: [
            mid_price_tx.object(pool_id),
            mid_price_tx.object.clock()
        ]
    })

    // Execute the transaction in dev mode to get the mid price
    const mid_price_bytes = (await client.devInspectTransactionBlock({
        sender: package_id, // Any address is fine
        transactionBlock: mid_price_tx
    }))

    if (!mid_price_bytes?.results?.[0]?.returnValues?.[0]?.[0]) {
        throw new Error('Failed to get mid price bytes from devInspectTransactionBlock');
    }

    // Parse the mid price from the bytes returned by devInspectTransactionBlock
    // The returned bytes are a U64, so we need to parse it as such
    const mid_price = BigInt(bcs.u64().parse(new Uint8Array(
        mid_price_bytes.results[0].returnValues[0][0]
    )))

    return mid_price
}

/**
 * Main function to fetch and display the mid price of SUI/USDC from DeepBook
 */
async function main(): Promise<void> {

    // Parse the pool ID from the bytes returned by devInspectTransactionBlock
    const pool_id = await getPoolId(
      DEEPBOOK_PACKAGE_ID,
      SUI_COIN_TYPE,
      USDC_COIN_TYPE,
      REGISTRY_ID
    )

    // Get the mid price of SUI/USDC
    const mid_price = await getPrice(
      pool_id,
      DEEPBOOK_PACKAGE_ID,
      SUI_COIN_TYPE,
      USDC_COIN_TYPE
    )

    // convert into USD
    const mid_price_in_usd = Number(mid_price) / 1000000
    console.log({ mid_price_in_usd })
}

// Execute the main function
main().then((_: any) => {})







